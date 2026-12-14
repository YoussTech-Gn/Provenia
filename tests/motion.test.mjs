// provenia motion (import of Kinetia reports) and gate rule G21.
// The two Kinetia reports in tests/fixtures/kinetia/ are real Kinetia output copied at b063e5a; the
// gate projects around them are SYNTHETIC (tests/fixtures/projects/make-projects.mjs).
import { test, before } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, writeFileSync, existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { makeProjects } from "./fixtures/projects/make-projects.mjs";
import { validate, loadSchema } from "../skills/provenia/scripts/lib/schema.mjs";

const cli = fileURLToPath(new URL("../skills/provenia/scripts/provenia.mjs", import.meta.url));
const kin = (name) => fileURLToPath(new URL(`./fixtures/kinetia/${name}.json`, import.meta.url));
let dir;
before(() => { dir = mkdtempSync(join(tmpdir(), "prov-motion-")); });
const run = (cmd, ...args) => spawnSync(process.execPath, [cli, cmd, ...args], { encoding: "utf8" });
const fresh = () => { makeProjects(dir); return join(dir, "verified"); };
const editConfig = (root, fn) => { const p = join(root, ".provenia/config.json"); writeFileSync(p, JSON.stringify(fn(JSON.parse(readFileSync(p, "utf8"))), null, 2)); };
const importInto = (root, report, ...args) => {
  const copy = join(root, `${report}.json`);
  writeFileSync(copy, readFileSync(kin(report)));
  return run("motion", "--from", copy, "--root", root, "--json", ...args);
};
const gateOf = (root, ...args) => run("gate", "--root", root, ...args);
const last = (r) => r.stdout.trim().split("\n").at(-1);

test("imports a real interrupt_probe report as lead, non-blocking motion-* checks with provenance", () => {
  const root = fresh();
  const r = importInto(root, "interrupt-probe", "--source", "src/tokens.css");
  assert.equal(r.status, 0, r.stderr);
  const env = JSON.parse(r.stdout);
  assert.deepEqual(validate(env, loadSchema("envelope")), []);
  assert.equal(env.tool, "provenia motion");
  assert.equal(env.surface, "web");
  assert.deepEqual(env.checks.map((c) => [c.id, c.status]), [["motion-reduced-motion", "PASS"], ["motion-interruption", "PASS"], ["motion-direction", "PASS"]]);
  for (const c of env.checks) {
    assert.equal(c.certainty, "lead"); assert.equal(c.blocking, false);
    assert.equal(c.evidence.reverifiable, false);
    assert.equal(c.evidence.producer.tool, "kinetia interrupt_probe");
    assert.match(c.evidence.producer.sha256, /^[0-9a-f]{64}$/);
    assert.ok(c.evidence.kinetia);
  }
  assert.deepEqual(env.run.inputs.map((i) => i.path), ["interrupt-probe.json", "src/tokens.css"]);
  const runDir = join(root, ".provenia/runs", env.run.id);
  assert.ok(existsSync(join(runDir, "motion.json")));
  assert.equal(readFileSync(join(runDir, "kinetia-source.json"), "utf8"), readFileSync(kin("interrupt-probe"), "utf8"));
});

test("a recording needs --surface; checks map underscores to hyphens and SKIPPED keeps its reason", () => {
  const root = fresh();
  assert.equal(importInto(root, "analyze-recording").status, 2);
  const r = importInto(root, "analyze-recording", "--surface", "android");
  assert.equal(r.status, 0, r.stderr);
  const env = JSON.parse(r.stdout);
  assert.equal(env.surface, "android");
  const ids = env.checks.map((c) => c.id);
  for (const id of ["motion-capture-adequate", "motion-single", "motion-still-runs", "motion-hold-observed", "motion-hold-position", "motion-holds-budget", "motion-interrupt-jump", "motion-duration", "motion-artifact-integrity"]) assert.ok(ids.includes(id), id);
  const skipped = env.checks.find((c) => c.id === "motion-interrupt-jump");
  assert.equal(skipped.status, "SKIPPED"); assert.equal(skipped.reason, "no --interrupt-at");
  const settle = env.measurements.find((m) => m.kind === "motion-settle");
  assert.equal(settle.class, "MEASURED"); assert.equal(settle.unit, "ms");
  assert.match(settle.method, /^kinetia analyze_recording 2\.0\.0, imported$/);
  assert.ok(env.measurements.some((m) => m.kind === "motion-peak"));
});

test("rejects other tools, other schema versions and bad flags (exit 2)", () => {
  const root = fresh();
  const other = join(root, "other.json");
  writeFileSync(other, JSON.stringify({ ...JSON.parse(readFileSync(kin("interrupt-probe"), "utf8")), tool: "provenia lint" }));
  assert.equal(run("motion", "--from", other, "--root", root).status, 2);
  writeFileSync(other, JSON.stringify({ ...JSON.parse(readFileSync(kin("interrupt-probe"), "utf8")), schema_version: "2.0" }));
  assert.equal(run("motion", "--from", other, "--root", root).status, 2);
  assert.equal(run("motion", "--root", root).status, 2);
  assert.equal(importInto(root, "interrupt-probe", "--surface", "desktop").status, 2);
  assert.equal(importInto(root, "interrupt-probe", "--source", "missing.tsx").status, 2);
});

test("G21: not required -> motion never changes the state or the gate line", () => {
  const root = fresh();
  const before = last(gateOf(root));
  const bad = join(root, "bad.json");
  const report = JSON.parse(readFileSync(kin("interrupt-probe"), "utf8"));
  report.checks[1].status = "FAIL";
  writeFileSync(bad, JSON.stringify(report));
  assert.equal(run("motion", "--from", bad, "--root", root).status, 0);
  const r = gateOf(root);
  assert.equal(r.status, 0, r.stdout);
  assert.doesNotMatch(last(r), /motion=/);
  assert.equal(last(r).replace(/\(.*\)/, ""), before.replace(/\(.*\)/, ""));
});

test("G21: required + PASS -> VERIFIED with motion=PASS; required + missing -> UNVERIFIED_DRAFT with the fix", () => {
  const root = fresh();
  editConfig(root, (c) => ({ ...c, motion: { required: true, surfaces: [] } }));
  const missing = gateOf(root);
  assert.equal(missing.status, 10);
  assert.match(missing.stdout, /fix: motion \(web\): run Kinetia `interrupt_probe` then `provenia motion --from <report\.json>`/);
  assert.match(last(missing), /motion=NOT_TESTED$/);
  assert.equal(importInto(root, "interrupt-probe").status, 0);
  const ok = gateOf(root);
  assert.equal(ok.status, 0, ok.stdout);
  assert.match(last(ok), /^PROVENIA GATE: VERIFIED_FOR_REVIEW \(.*\) motion=PASS$/);
});

test("G21: required + FAIL -> UNVERIFIED_DRAFT, never BLOCKED; RTL also needs motion-direction", () => {
  const root = fresh();
  editConfig(root, (c) => ({ ...c, rtl: true, motion: { required: true, surfaces: ["web"] } }));
  const report = JSON.parse(readFileSync(kin("interrupt-probe"), "utf8"));
  report.checks = report.checks.filter((c) => c.id !== "direction");
  writeFileSync(join(root, "nodir.json"), JSON.stringify(report));
  assert.equal(run("motion", "--from", join(root, "nodir.json"), "--root", root).status, 0);
  const noDir = gateOf(root);
  assert.equal(noDir.status, 10);
  assert.match(noDir.stdout, /motion-direction/);
  report.checks.push({ id: "direction", status: "FAIL", evidence: {} });
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 1100); // a newer generatedAt for the second import
  writeFileSync(join(root, "faildir.json"), JSON.stringify({ ...report, generatedAt: "2026-12-13T00:00:00Z" }));
  assert.equal(run("motion", "--from", join(root, "faildir.json"), "--root", root).status, 0);
  const fail = gateOf(root);
  assert.equal(fail.status, 10, fail.stdout);
  assert.match(last(fail), /motion=FAIL$/);
});

test("G21: editing a --source file makes the imported evidence stale", () => {
  const root = fresh();
  editConfig(root, (c) => ({ ...c, motion: { required: true } }));
  assert.equal(importInto(root, "interrupt-probe", "--source", "refs/R1.txt").status, 0);
  assert.equal(gateOf(root).status, 0);
  writeFileSync(join(root, "refs/R1.txt"), "changed\n");
  const r = gateOf(root);
  assert.equal(r.status, 10);
  assert.match(last(r), /motion=NOT_TESTED$/);
});

test("report lists imported motion evidence; --reverify says it is not re-verified", () => {
  const root = fresh();
  assert.equal(importInto(root, "interrupt-probe").status, 0);
  assert.match(gateOf(root, "--reverify").stdout, /warning: runs\/.+\/motion\.json: imported from Kinetia, not re-verified/);
  assert.equal(run("report", "--root", root).status, 0);
  const md = readFileSync(join(root, ".provenia/report.md"), "utf8");
  assert.match(md, /## Motion evidence \(imported from Kinetia\)/);
  assert.match(md, /motion-interruption.*PASS.*kinetia interrupt_probe 2\.0\.0/);
});
