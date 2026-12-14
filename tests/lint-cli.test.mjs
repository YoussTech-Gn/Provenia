import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { validate, loadSchema } from "../skills/provenia/scripts/lib/schema.mjs";

const cli = fileURLToPath(new URL("../skills/provenia/scripts/provenia.mjs", import.meta.url));
const root = fileURLToPath(new URL("..", import.meta.url));

function run(args) {
  const out = mkdtempSync(join(tmpdir(), "prov-lint-"));
  const res = spawnSync(process.execPath, [cli, "lint", ...args, "--out", out, "--quiet"], { cwd: root, encoding: "utf8" });
  return { ...res, out };
}

test("bad-rtl exits 1 with the required RTL rules and good-rtl exits 0", () => {
  const bad = run(["tests/fixtures/web/bad-rtl", "--rtl", "on", "--format", "json"]);
  assert.equal(bad.status, 1);
  const badEnv = JSON.parse(bad.stdout);
  assert.deepEqual(validate(badEnv, loadSchema("envelope")), []);
  for (const id of ["rtl-physical-margin-padding", "rtl-text-align-physical", "rtl-arabic-article-latin", "rtl-mixed-digits"]) {
    assert.ok(badEnv.findings.some((f) => f.ruleId === id), id);
  }
  assert.equal(badEnv.summary.drift.spacing.band === "healthy" || badEnv.summary.drift.spacing.band === "drifting" || badEnv.summary.drift.spacing.band === "systemic", true);
  const good = run(["tests/fixtures/web/good-rtl", "--rtl", "on", "--format", "json"]);
  assert.equal(good.status, 0);
  const goodEnv = JSON.parse(good.stdout);
  assert.equal(goodEnv.checks[0].status, "PASS");
  assert.equal(goodEnv.findings.length, 0);
  assert.ok(goodEnv.inventory.tokens.some((t) => t.name === "--space-4"));
  rmSync(bad.out, { recursive: true, force: true });
  rmSync(good.out, { recursive: true, force: true });
});

test("nativewind-v4-bad exits 1 and the clean, stylesheet and second-system fixtures report their rules", () => {
  const bad = run(["tests/fixtures/rn/nativewind-v4-bad", "--format", "json"]);
  assert.equal(bad.status, 1);
  const env = JSON.parse(bad.stdout);
  for (const id of ["nw-physical-class", "nw-text-start-unsupported", "nw-rtl-variant-native", "rtl-rn-physical", "mobile-font-scaling-disabled", "mobile-safearea-magic-padding", "token-hardcoded-color"]) {
    assert.ok(env.findings.some((f) => f.ruleId === id), id);
  }
  const physical = env.findings.find((f) => f.ruleId === "rtl-rn-physical");
  assert.equal(physical.severity, "warn");
  assert.equal(physical.certainty, "lead");
  assert.equal(physical.swap, "on");
  assert.equal(env.findings.find((f) => f.ruleId === "nw-rtl-variant-native").certainty, "lead");
  const sheet = env.findings.find((f) => f.ruleId === "token-hardcoded-color");
  assert.match(sheet.file, /App\.tsx/);
  const good = run(["tests/fixtures/rn/lint-nativewind-v4-good", "--format", "json"]);
  assert.equal(good.status, 0);
  assert.equal(JSON.parse(good.stdout).findings.length, 0);
  const sheetBad = run(["tests/fixtures/rn/stylesheet-bad", "--format", "json"]);
  const sheetIds = JSON.parse(sheetBad.stdout).findings.map((f) => f.ruleId);
  assert.ok(sheetIds.includes("rtl-rn-physical"));
  assert.ok(sheetIds.includes("token-hardcoded-color"));
  const second = run(["tests/fixtures/rn/second-system", "--format", "json"]);
  assert.equal(second.status, 0);
  assert.ok(JSON.parse(second.stdout).findings.some((f) => f.ruleId === "mobile-second-styling-system"));
  for (const dir of [bad, good, sheetBad, second]) rmSync(dir.out, { recursive: true, force: true });
});

test("text output is file:line:column and sarif is 2.1.0", () => {
  const textOut = mkdtempSync(join(tmpdir(), "prov-lint-"));
  const text = spawnSync(process.execPath, [cli, "lint", "tests/fixtures/web/bad-rtl", "--rtl", "on", "--format", "text", "--out", textOut], { cwd: root, encoding: "utf8" });
  assert.match(text.stdout, /styles\.css:\d+:\d+ rtl-physical-margin-padding margin-left → margin-inline-start/);
  const sarifRun = run(["tests/fixtures/web/bad-rtl", "--rtl", "on", "--format", "sarif"]);
  const sarif = JSON.parse(sarifRun.stdout);
  assert.equal(sarif.version, "2.1.0");
  assert.ok(sarif.runs[0].results.some((r) => r.ruleId === "rtl-mixed-digits" && r.level === "error"));
  rmSync(textOut, { recursive: true, force: true });
  rmSync(sarifRun.out, { recursive: true, force: true });
});

test("a baseline hides known fingerprints", () => {
  const dir = mkdtempSync(join(tmpdir(), "prov-lint-"));
  const baseline = join(dir, "lint-baseline.json");
  const first = spawnSync(process.execPath, [cli, "lint", "tests/fixtures/web/bad-rtl", "--rtl", "on", "--format", "json", "--write-baseline", "--baseline", baseline, "--out", dir, "--quiet"], { cwd: root, encoding: "utf8" });
  assert.equal(first.status, 1);
  assert.ok(readFileSync(baseline, "utf8").includes("rtl-mixed-digits"));
  const second = spawnSync(process.execPath, [cli, "lint", "tests/fixtures/web/bad-rtl", "--rtl", "on", "--format", "json", "--baseline", baseline, "--out", dir, "--quiet"], { cwd: root, encoding: "utf8" });
  assert.equal(JSON.parse(second.stdout).findings.length, 0);
  assert.equal(second.status, 0);
  rmSync(dir, { recursive: true, force: true });
});

test("a bad format is a usage error", () => {
  const res = spawnSync(process.execPath, [cli, "lint", "--format", "xml"], { cwd: root, encoding: "utf8" });
  assert.equal(res.status, 2);
});

// P0-3: token names become ledger ids that satisfy proof.schema.json.
test("P0-3: ledgerId maps token names to proof-schema ids and the inventory carries them", async () => {
  const { ledgerId } = await import("../skills/provenia/scripts/lib/lint/engine.mjs");
  assert.equal(ledgerId("--Color_Accent"), "color-accent");
  assert.equal(ledgerId("--space-4"), "space-4");
  assert.equal(ledgerId("color.accent"), "color.accent");
  const pattern = new RegExp(loadSchema("proof").$defs.entry.properties.id.pattern);
  const good = run(["tests/fixtures/web/good-rtl", "--rtl", "on", "--format", "json"]);
  const env = JSON.parse(good.stdout);
  assert.ok(env.inventory.tokens.length > 0);
  for (const t of env.inventory.tokens) assert.match(t.ledgerId, pattern, t.name);
  assert.equal(env.inventory.tokens.find((t) => t.name === "--space-4").ledgerId, "space-4");
  assert.equal(env.inventory.changed, undefined);
  rmSync(good.out, { recursive: true, force: true });
});

test("P0-3: --changed emits inventory.changed with only the tokens of changed files", () => {
  const dir = mkdtempSync(join(tmpdir(), "prov-lint-changed-"));
  const g = (...a) => spawnSync("git", a, { cwd: dir, encoding: "utf8" });
  if (g("init", "-q").status !== 0) return; // git missing: nothing to test
  writeFileSync(join(dir, "a.tokens.css"), ":root { --space-a: 4px; }\n");
  writeFileSync(join(dir, "b.tokens.css"), ":root { --space-b: 8px; }\n");
  g("add", "."); g("-c", "user.email=t@t", "-c", "user.name=t", "commit", "-qm", "base");
  writeFileSync(join(dir, "b.tokens.css"), ":root { --space-b: 12px; }\n");
  const out = mkdtempSync(join(tmpdir(), "prov-lint-"));
  const res = spawnSync(process.execPath, [cli, "lint", "--root", dir, "--changed", "--format", "json", "--out", out, "--quiet"], { cwd: dir, encoding: "utf8" });
  const env = JSON.parse(res.stdout);
  assert.deepEqual(env.inventory.changed, ["space-b"]);
  assert.ok(env.inventory.tokens.some((t) => t.ledgerId === "space-a"));
  rmSync(dir, { recursive: true, force: true }); rmSync(out, { recursive: true, force: true });
});
