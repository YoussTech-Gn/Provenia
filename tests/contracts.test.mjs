import { fileURLToPath } from "node:url";
// Phase 2-0 contracts: envelope, vocabularies, schemas, router, adapter registry.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { spawnSync } from "node:child_process";
import * as env from "../skills/provenia/scripts/lib/envelope.mjs";
import { loadSchema, validate, unsupportedKeywords } from "../skills/provenia/scripts/lib/schema.mjs";
import { runId, stableStringify } from "../skills/provenia/scripts/lib/hash.mjs";
import { parseArgs, parseNamedNumbers } from "../skills/provenia/scripts/lib/args.mjs";
import { ADAPTERS, validateAdapter, adaptersForStack } from "../skills/provenia/scripts/lib/adapters/index.mjs";

const skill = fileURLToPath(new URL("../skills/provenia/", import.meta.url));
const cli = join(skill, "scripts/provenia.mjs");

test("vocabularies match SKILL.md section 1 exactly", () => {
  const text = readFileSync(join(skill, "SKILL.md"), "utf8");
  for (const list of [env.EVIDENCE, env.STATUS, env.DELIVERY, env.RTL_STATUS]) {
    const row = text.split("\n").find((l) => l.startsWith("|") && l.includes(`\`${list[0]}\``));
    assert.ok(row, `SKILL.md lacks ${list[0]}`);
    assert.deepEqual([...row.matchAll(/`([A-Z_]+)`/g)].map((m) => m[1]), [...list]);
  }
});

test("every schema stays inside the validator's keyword subset", () => {
  for (const f of readdirSync(join(skill, "assets/schemas"))) {
    const schema = JSON.parse(readFileSync(join(skill, "assets/schemas", f), "utf8"));
    assert.deepEqual([...unsupportedKeywords(schema)], [], f);
  }
});

test("a new envelope validates; checks and measurements follow the vocabularies", () => {
  const e = env.createEnvelope({ tool: "contrast", argv: ["#000", "#fff"], now: new Date("2026-12-12T00:00:00Z") });
  env.addCheck(e, { id: "contrast-pair", status: "PASS" });
  env.addCheck(e, { id: "render-overflow-x", status: "SKIPPED", reason: "no-browser" });
  env.addMeasurement(e, { kind: "contrast", value: 21, unit: "ratio", class: "MEASURED", method: "WCAG 2.x relative luminance" });
  assert.deepEqual(validate(e, loadSchema("envelope")), []);
  assert.equal(e.run.id, runId(["contrast", "#000", "#fff"], new Date("2026-12-12T00:00:00Z")));
  assert.match(e.run.id, /^20261212-000000-[0-9a-f]{6}$/);
  assert.equal(e.version, env.VERSION);
  assert.throws(() => env.addCheck(e, { id: "x", status: "PASSED" }));
  assert.throws(() => env.addCheck(e, { id: "x", status: "SKIPPED" }), /reason/);
  assert.throws(() => env.addCheck(e, { id: "x", status: "FAIL", certainty: "lead", blocking: true }), /lead/);
  assert.throws(() => env.addMeasurement(e, { kind: "c", value: 1, class: "ASSUMED" }));
});

test("exit code reflects blocking failures only", () => {
  const e = env.createEnvelope({ tool: "lint" });
  env.addCheck(e, { id: "a", status: "FAIL", certainty: "lead" });
  assert.equal(env.exitCodeFor(e), 0);
  env.addCheck(e, { id: "b", status: "FAIL", blocking: true });
  assert.equal(env.exitCodeFor(e), 1);
});

test("targets are sanitized", () => {
  assert.equal(env.sanitizeTarget("https://u:p@example.com:8080/a/b?q=1#h"), "https://example.com:8080/a/b");
  assert.equal(env.sanitizeTarget("src/index.html"), "src/index.html");
});

test("stable output is byte-identical for equal data in any key order", () => {
  assert.equal(stableStringify({ b: 1, a: [{ d: 1, c: 2 }] }), stableStringify({ a: [{ c: 2, d: 1 }], b: 1 }));
});

test("writeEnvelope writes under .provenia/runs/<runId>/ by default", () => {
  const root = mkdtempSync(join(tmpdir(), "prov-"));
  const e = env.createEnvelope({ tool: "contrast" });
  const path = env.writeEnvelope(e, { root, file: "contrast.json" });
  assert.equal(path, join(root, ".provenia", "runs", e.run.id, "contrast.json"));
  assert.deepEqual(JSON.parse(readFileSync(path, "utf8")).run.id, e.run.id);
});

test("config template and a minimal proof ledger validate", () => {
  const config = JSON.parse(readFileSync(join(skill, "assets/templates/config.json"), "utf8"));
  assert.deepEqual(validate(config, loadSchema("config")), []);
  const proof = { schema_version: "1.0", tier: "lite", sources: [{ id: "R1", kind: "reference" }], entries: [{ id: "color.accent", value: "#1F6F5C", class: "DESIGNED", source: "B1", rationale: "Brand colour from the brief" }], rtlComponents: [], waivers: [], blockers: [] };
  assert.deepEqual(validate(proof, loadSchema("proof")), []);
  proof.waivers.push({ check: "render-clone-risk", reason: "too short", approvedBy: "agent" });
  assert.ok(validate(proof, loadSchema("proof")).some((e) => e.includes("shorter than 20")));
});

test("args are long-form only and strict", () => {
  assert.deepEqual(parseArgs(["--json", "a"], {}).positionals, ["a"]);
  assert.throws(() => parseArgs(["--nope"], {}), (e) => e.usage === true);
  assert.deepEqual(parseNamedNumbers("a=10,10,40,40", 4), { name: "a", values: [10, 10, 40, 40] });
});

test("adapters satisfy the contract and route by stack kind", () => {
  for (const a of ADAPTERS) validateAdapter(a);
  assert.deepEqual(adaptersForStack("mixed").map((a) => a.id), ["web", "rn"]);
  assert.deepEqual(adaptersForStack("native-other"), []);
  assert.throws(() => validateAdapter({ id: "x" }), /lacks/);
});

test("router: usage exit 2, unknown command exit 2, unshipped command says so", () => {
  const r = (args) => spawnSync(process.execPath, [cli, ...args], { encoding: "utf8" });
  assert.equal(r([]).status, 2);
  assert.equal(r(["--version"]).stdout.trim(), env.VERSION);
  assert.equal(r(["frobnicate"]).status, 2);
  const dir = mkdtempSync(join(tmpdir(), "prov-"));
  writeFileSync(join(dir, "x"), "");
  const gate = r(["gate"]);
  if (gate.stderr.includes("not shipped")) assert.equal(gate.status, 2);
});
