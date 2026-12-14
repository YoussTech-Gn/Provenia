// Gate rules G1–G20 (references/verification.md) against generated, SYNTHETIC fixture projects.
import { test, before } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, rmSync } from "node:fs";
import { dirname } from "node:path";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { makeProjects, contrastRun, envelope } from "./fixtures/projects/make-projects.mjs";
import { runGate } from "../skills/provenia/scripts/cmd/gate.mjs";
import { colorDelta, valuesMatch } from "../skills/provenia/scripts/lib/gate.mjs";

const cli = fileURLToPath(new URL("../skills/provenia/scripts/provenia.mjs", import.meta.url));
let dir;
before(() => { dir = mkdtempSync(join(tmpdir(), "prov-gate-")); makeProjects(dir); });
const gate = (name, ...args) => spawnSync(process.execPath, [cli, "gate", "--root", join(dir, name), ...args], { encoding: "utf8" });
const lastLine = (r) => r.stdout.trim().split("\n").at(-1);
const put = (p, data) => { mkdirSync(dirname(p), { recursive: true }); writeFileSync(p, JSON.stringify(data)); };
const edit = (name, file, fn) => { const p = join(dir, name, file); writeFileSync(p, JSON.stringify(fn(JSON.parse(readFileSync(p, "utf8"))), null, 2)); };

test("web projects: verified 0, unverified 10, spec-only 10, blocked 11, with the exact gate line", () => {
  for (const [name, code, state] of [["verified", 0, "VERIFIED_FOR_REVIEW"], ["unverified", 10, "UNVERIFIED_DRAFT"], ["spec-only", 10, "UNVERIFIED_DRAFT"], ["blocked", 11, "BLOCKED"]]) {
    const r = gate(name);
    assert.equal(r.status, code, `${name}: ${r.stdout}${r.stderr}`);
    assert.match(lastLine(r), new RegExp(`^PROVENIA GATE: ${state} \\(pass \\d+, fail \\d+, skipped \\d+, waived \\d+\\)$`));
  }
});

test("gate.json is written and validates its own line", () => {
  gate("verified");
  const out = JSON.parse(readFileSync(join(dir, "verified/.provenia/gate.json"), "utf8"));
  assert.equal(out.state, "VERIFIED_FOR_REVIEW");
  assert.ok(out.line.startsWith("PROVENIA GATE: VERIFIED_FOR_REVIEW"));
});

test("tampering a measured value makes the entry measured-unverifiable (exit 10), also under --reverify", () => {
  makeProjects(dir);
  edit("verified", ".provenia/proof.json", (p) => { p.entries[0].value = "#FF0000"; return p; });
  for (const r of [gate("verified"), gate("verified", "--reverify")]) {
    assert.equal(r.status, 10);
    assert.match(r.stdout, /measured-unverifiable color\.accent/);
    assert.match(r.stdout, /implemented-unresolved color\.accent/);
  }
  makeProjects(dir);
});

test("a changed input file makes its artifacts stale, so required checks count as missing", () => {
  makeProjects(dir);
  writeFileSync(join(dir, "verified/src/tokens.css"), ":root { --color-accent: #000000; }\n");
  const r = gate("verified");
  assert.equal(r.status, 10);
  assert.match(r.stdout, /web: run or record lint/);
  makeProjects(dir);
});

test("INFERRED value in use is implemented-unresolved; DESIGNED needs a rationale", () => {
  makeProjects(dir);
  edit("verified", ".provenia/proof.json", (p) => { p.entries[1].class = "INFERRED"; return p; });
  assert.match(gate("verified").stdout, /implemented-unresolved space\.md/);
  makeProjects(dir);
  edit("verified", ".provenia/proof.json", (p) => { p.entries[1].rationale = "short"; return p; });
  assert.match(gate("verified").stdout, /DESIGNED needs a source and a rationale/);
  makeProjects(dir);
});

test("blocking FAIL caps the state; an agent waiver cannot waive render-target-wcag, a user waiver can", () => {
  makeProjects(dir);
  edit("verified", ".provenia/runs/r1/render.json", (e) => { e.checks[1] = { ...e.checks[1], status: "FAIL", blocking: true }; return e; });
  assert.equal(gate("verified").status, 10);
  edit("verified", ".provenia/proof.json", (p) => { p.waivers = [{ check: "render-target-wcag", reason: "The client's legacy toolbar must keep its size.", approvedBy: "agent" }]; return p; });
  const r = gate("verified");
  assert.equal(r.status, 10);
  assert.match(r.stdout, /only the user can waive this check/);
  edit("verified", ".provenia/proof.json", (p) => { p.waivers[0].approvedBy = "user"; return p; });
  const ok = gate("verified");
  assert.equal(ok.status, 0, ok.stdout);
  assert.match(lastLine(ok), /waived 1/);
  makeProjects(dir);
});

test("schema failure is BLOCKED; no references without independent design is BLOCKED", () => {
  makeProjects(dir);
  edit("verified", ".provenia/proof.json", (p) => { p.entries[0].class = "ASSUMED"; return p; });
  assert.equal(gate("verified").status, 11);
  makeProjects(dir);
  edit("verified", ".provenia/refs.json", () => ({ refs: [] }));
  edit("verified", ".provenia/proof.json", (p) => { p.sources = p.sources.filter((s) => s.kind !== "reference"); return p; });
  assert.equal(gate("verified").status, 11);
  edit("verified", ".provenia/config.json", (c) => ({ ...c, independentDesign: true }));
  assert.equal(gate("verified").status, 0);
  makeProjects(dir);
});

test("mobile surfaces (G15–G19)", () => {
  const v = gate("mobile-verified");
  assert.equal(v.status, 0, v.stdout);
  assert.match(lastLine(v), /surfaces: web=VERIFIED_FOR_REVIEW android=VERIFIED_FOR_REVIEW$/);
  const rnweb = gate("mobile-rnweb-only");
  assert.equal(rnweb.status, 10);
  assert.match(rnweb.stdout, /android: run render --target android/);
  assert.equal(runGate(join(dir, "mobile-rnweb-only")).out.findings.find((f) => f.id === "no-native-evidence").rule, "G19");
  const stale = gate("mobile-stale");
  assert.equal(stale.status, 10);
  assert.ok(runGate(join(dir, "mobile-stale")).out.rules.some((r) => r.id === "G18" && r.outcome === "fail"));
  const narrowed = gate("mobile-scope-narrowed");
  assert.equal(narrowed.status, 10);
  assert.match(narrowed.stdout, /scope-narrowed-by-agent ios/);
  const ios = gate("mobile-ios-out-of-scope");
  assert.equal(ios.status, 0);
  assert.match(lastLine(ios), /ios=OUT_OF_SCOPE/);
});

test("G20: a failed device restore is a warning only", () => {
  makeProjects(dir);
  edit("mobile-verified", ".provenia/native/n1/render-android.json", (e) => { e.restore = { ok: false, commands: ["adb shell settings put system font_scale 1.0"] }; return e; });
  const r = gate("mobile-verified");
  assert.equal(r.status, 0);
  assert.match(r.stdout, /warning: G20 .*font_scale 1\.0/);
  makeProjects(dir);
});

test("value comparison tolerances", () => {
  assert.ok(colorDelta("#1F6F5C", "#1F6F5D") <= 1);
  assert.ok(!valuesMatch("#1F6F5C", "#2F6F5C"));
  assert.ok(valuesMatch(16, 16.4));
  assert.ok(!valuesMatch(16, 16.6));
});

test("an unknown --hook name is a usage error", () => {
  assert.equal(gate("verified", "--hook", "claude-code").status, 2);
});

test("report writes the proof table, gate line and rn-web label", async () => {
  makeProjects(dir);
  const r = spawnSync(process.execPath, [cli, "report", "--root", join(dir, "mobile-rnweb-only")], { encoding: "utf8" });
  assert.equal(r.status, 0);
  const md = readFileSync(join(dir, "mobile-rnweb-only/.provenia/report.md"), "utf8");
  assert.match(md, /\| `color\.accent` \| #1F6F5C hex \| MEASURED \|/);
  assert.match(md, /PROVENIA GATE: UNVERIFIED_DRAFT/);
  assert.match(md, /native checks NOT_TESTED/);
});

// P0-1: a newer run of the same producer supersedes the older one; nothing is hidden.
test("P0-1: a newer contrast PASS supersedes an older FAIL, and gate.json lists what was ignored", () => {
  makeProjects(dir);
  const r = gate("superseded");
  assert.equal(r.status, 0, r.stdout);
  assert.doesNotMatch(r.stdout, /fix: contrast/);
  const { out } = runGate(join(dir, "superseded"));
  assert.deepEqual(out.superseded.map((s) => s.rel).sort(), ["runs/c1/contrast.json", "runs/c2/contrast.json"]);
  assert.ok(out.superseded.every((s) => s.by === "runs/c3/contrast.json"));
  const report = spawnSync(process.execPath, [cli, "report", "--root", join(dir, "superseded")], { encoding: "utf8" });
  assert.equal(report.status, 0);
  assert.match(readFileSync(join(dir, "superseded/.provenia/report.md"), "utf8"), /Superseded runs \(not counted\)[\s\S]*runs\/c2\/contrast\.json/);
});

test("P0-1: two lint runs count once (the newest)", () => {
  makeProjects(dir);
  const older = envelope("lint", "none", { id: "20261212-010000-dddddd", checks: [{ id: "token-hardcoded-color", status: "FAIL", blocking: true, certainty: "certain", evidence: {} }], extra: { generatedAt: "2026-12-12T01:00:00Z", inventory: { tokens: ["color.accent", "space.md"] } } });
  put(join(dir, "verified/.provenia/runs/l0/lint.json"), { ...older, generatedAt: "2026-12-11T23:00:00Z" });
  const r = gate("verified");
  assert.equal(r.status, 0, r.stdout);
  const { out } = runGate(join(dir, "verified"));
  assert.deepEqual(out.superseded.map((s) => s.rel), ["runs/l0/lint.json"]);
  makeProjects(dir);
});

test("P0-1: runs with different --scope never supersede each other", () => {
  makeProjects(dir);
  put(join(dir, "verified/.provenia/runs/c9/contrast.json"), contrastRun("FAIL", "2026-12-12T05:00:00Z", "20261212-050000-eeeeee", "dark"));
  const r = gate("verified");
  assert.equal(r.status, 10, r.stdout);
  assert.match(r.stdout, /fix: contrast \(runs\/c9\/contrast\.json\)/);
  assert.equal(runGate(join(dir, "verified")).out.superseded.length, 0);
  makeProjects(dir);
});

test("P0-1: a stale run never supersedes a fresh one (freshness is applied first)", () => {
  makeProjects(dir);
  const p = join(dir, "verified/.provenia/runs/l1/lint.json");
  const newer = JSON.parse(readFileSync(p, "utf8"));
  newer.generatedAt = "2026-12-13T00:00:00Z";
  newer.run.inputs = [{ path: "src/tokens.css", sha256: "0".repeat(64) }];
  put(join(dir, "verified/.provenia/runs/l9/lint.json"), newer);
  const r = gate("verified");
  assert.equal(r.status, 0, r.stdout);
  assert.equal(runGate(join(dir, "verified")).out.superseded.length, 0);
  makeProjects(dir);
});

// P0-2: a real `contrast` envelope (not the hand-written fixture) satisfies the web adapter.
test("P0-2: gate accepts the envelope the real contrast command writes", () => {
  makeProjects(dir);
  rmSync(join(dir, "verified/.provenia/runs/c1"), { recursive: true });
  const before = gate("verified");
  assert.match(before.stdout, /web: run or record contrast/);
  const r = spawnSync(process.execPath, [cli, "contrast", "#000", "#fff", "--out", join(dir, "verified/.provenia/runs/real")], { encoding: "utf8" });
  assert.equal(r.status, 0, r.stderr);
  const after = gate("verified");
  assert.equal(after.status, 0, after.stdout);
  assert.doesNotMatch(after.stdout, /run or record contrast/);
  makeProjects(dir);
});

// P0-3: G6 with the object inventory the real lint command emits.
test("P0-3: G6 reads object tokens by ledger id and names both ids in the fix", () => {
  makeProjects(dir);
  const objects = [{ name: "--color-accent", value: "#1F6F5C", file: "src/tokens.css", kind: "css-var", ledgerId: "color-accent" }, { name: "--space-md", value: "16px", file: "src/tokens.css", kind: "css-var", ledgerId: "space-md" }];
  edit("verified", ".provenia/runs/l1/lint.json", (e) => { e.inventory = { tokens: objects }; return e; });
  edit("verified", ".provenia/proof.json", (p) => { p.entries.push({ ...p.entries[1], id: "color-accent", usedBy: [] }); return p; });
  const r = gate("verified");
  assert.equal(r.status, 10);
  assert.match(r.stdout, /add an entry with id "space-md" for token --space-md \(src\/tokens\.css\)/);
  assert.doesNotMatch(r.stdout, /object Object/);
  edit("verified", ".provenia/proof.json", (p) => { p.entries.push({ ...p.entries[1], id: "space-md", usedBy: [] }); return p; });
  assert.equal(gate("verified").status, 0);
  // Tokens without ledgerId (older lint output) are mapped the same way.
  edit("verified", ".provenia/runs/l1/lint.json", (e) => { e.inventory.tokens.forEach((t) => delete t.ledgerId); return e; });
  assert.equal(gate("verified").status, 0);
  makeProjects(dir);
});
