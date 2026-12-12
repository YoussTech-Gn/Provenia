import { test } from "node:test";
import assert from "node:assert/strict";
import { writeFileSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { cli, temporary, expected } from "./measurement-helpers.mjs";
import { measureContrast } from "../skills/provenia/scripts/cmd/contrast.mjs";
import { validate, loadSchema } from "../skills/provenia/scripts/lib/schema.mjs";

test("CLI exact pairs use shared valid envelopes and match generated results", () => {
  for (const row of expected.contrast) {
    const result = cli("contrast", [row.foreground, row.background, "--json"]);
    assert.equal(result.status, row.aa_text ? 0 : 1, result.stderr);
    assert.deepEqual(validate(result.envelope, loadSchema("envelope")), []);
    assert.equal(result.envelope.surface, "none");
    assert.deepEqual(result.envelope.results[0], row);
    const m = result.envelope.measurements[0];
    assert.equal(m.class, "MEASURED"); assert.equal(m.value, row.ratio);
    assert.deepEqual(JSON.parse(readFileSync(join(result.out, "contrast.json"), "utf8")), result.envelope);
  }
});
test("pairs aliases, object forms, input hashes, large thresholds and file output", () => {
  const dir = temporary(), path = join(dir, "pairs.json");
  const pairs = [["#000", "#fff"], { foreground: "#888", background: "#fff", large: true }];
  writeFileSync(path, JSON.stringify({ pairs }));
  for (const flag of ["--pairs", "--pairs-file"]) {
    const r = cli("contrast", [flag, path, "--json"]);
    assert.equal(r.status, 0, r.stderr);
    assert.equal(r.envelope.results.length, pairs.length);
    assert.equal(r.envelope.run.inputs[0].sha256.length, 64);
    assert.equal(r.envelope.results[1].large_text, true);
  }
  const normal = cli("contrast", ["#888", "#fff", "--json"]);
  const large = cli("contrast", ["#888", "#fff", "--large", "--json"]);
  assert.equal(normal.status, 1); assert.equal(large.status, 0);
  assert.equal(normal.envelope.results[0].ratio_exact, large.envelope.results[0].ratio_exact);
});
test("alpha uses the full chain and never guesses an opaque backdrop", () => {
  const r = cli("contrast", ["#0008", "#fff8", "--over", "#3338", "--over", "#fff", "--json"]);
  assert.ok(r.envelope, r.stderr);
  assert.equal(r.envelope.results[0].ratio_exact, measureContrast("#0008", "#fff8", { over: ["#3338", "#fff"] }).ratio_exact);
  assert.equal(cli("contrast", ["#0008", "#fff8"]).status, 2);
  assert.match(cli("contrast", ["#0008", "#fff8"]).stderr, /backdrop required/);
  assert.equal(cli("contrast", ["#0008", "#fff", "--json"]).envelope.results[0].resolved_background, "#FFFFFF");
});
test("thresholds use exact ratios, invalid inputs are usage errors, quiet still writes", () => {
  const below = measureContrast("rgb(118.7 118.7 118.7)", "#fff");
  assert.deepEqual(below, expected.thresholdBoundary);
  assert.equal(below.ratio, 4.5); assert.ok(below.ratio_exact < 4.5); assert.equal(below.aa_text, false);
  for (const args of [[], ["#fff"], ["bad", "#fff"], ["#fff", "#000", "--unknown"], ["--pairs", "absent.json"]]) assert.equal(cli("contrast", args).status, 2);
  const path = join(temporary(), "bad.json");
  for (const bad of ["{", "[]", '[{"fg":"#fff","bg":"#000","large":"yes"}]', '[{"fg":"#fff","bg":"#000","over":"#fff"}]']) {
    writeFileSync(path, bad); assert.equal(cli("contrast", ["--pairs", path]).status, 2);
  }
  const quiet = cli("contrast", ["#000", "#fff", "--quiet"]);
  assert.equal(quiet.status, 0); assert.equal(quiet.stdout, "");
  assert.ok(readFileSync(join(quiet.out, "contrast.json")).length);
});
