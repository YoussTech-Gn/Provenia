import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { lintSources, ruleIdsForProfile } from "../skills/provenia/scripts/lib/lint/engine.mjs";
import { casesFor } from "./helpers/lint-cases.mjs";

const root = fileURLToPath(new URL("..", import.meta.url));
const cli = fileURLToPath(new URL("../skills/provenia/scripts/provenia.mjs", import.meta.url));
const rules = JSON.parse(readFileSync(new URL("../skills/provenia/assets/rules/rules.json", import.meta.url), "utf8")).rules;
const family = JSON.parse(readFileSync(new URL("../skills/provenia/assets/rules/family-map.json", import.meta.url), "utf8"));

test("family-map provenia ids exist in rules.json", () => {
  const ids = new Set(rules.map((rule) => rule.id));
  assert.ok(Array.isArray(family.entries));
  assert.ok(family.entries.length > 0);
  for (const entry of family.entries) {
    assert.equal(ids.has(entry.provenia), true, entry.provenia);
    assert.ok(entry.lumeni);
    assert.ok(entry.relation === "same" || entry.relation === "overlap", entry.provenia);
    assert.equal(typeof entry.note, "string");
  }
  const pairs = new Map(family.entries.map((entry) => [`${entry.provenia}\0${entry.lumeni}`, entry]));
  for (const [provenia, lumeni] of [
    ["a11y-viewport-zoom-blocked", "web:viewport-zoom-blocked"],
    ["a11y-icon-button-name", "web:icon-only-name"],
    ["mobile-touchable-legacy", "rn:touchable-opacity"],
    ["mobile-font-scaling-disabled", "rn:font-scaling-disabled"],
    ["mobile-alert-routine", "rn:alert-success"],
    ["mobile-keyboard-unmanaged", "rn:keyboard-avoiding-behavior"],
    ["rtl-tailwind-physical", "web:tailwind-physical"],
    ["rtl-latin-punct", "copy:ar-latin-punct"],
    ["rtl-mixed-digits", "copy:ar-mixed-digits"],
    ["a11y-paste-blocked", "web:paste-blocked"],
  ]) assert.ok(pairs.has(`${provenia}\0${lumeni}`), `${provenia} → ${lumeni}`);
  for (const id of ["rtl-float-physical", "rtl-physical-radius", "token-hardcoded-length", "copy-filler"]) {
    assert.equal(family.entries.some((entry) => entry.provenia === id), false, id);
  }
});

test("visual-only is the unmapped token, slop and nativewind rules plus the optical rules", () => {
  const mapped = new Set(family.entries.map((entry) => entry.provenia));
  const expected = rules.filter((rule) => {
    if (rule.id.startsWith("opt-") || rule.id === "mobile-continuous-corners") return true;
    if (!["tokens", "slop", "nativewind"].includes(rule.category)) return false;
    return !mapped.has(rule.id);
  }).map((rule) => rule.id).sort();
  assert.deepEqual(ruleIdsForProfile("visual-only").sort(), expected);
  assert.equal(ruleIdsForProfile("full"), null);
  assert.equal(expected.includes("token-hardcoded-color"), false);
  assert.equal(expected.includes("nw-physical-class"), false);
  assert.equal(expected.includes("opt-tabular-nums-missing"), true);
  assert.equal(expected.includes("mobile-continuous-corners"), true);
  assert.equal(expected.includes("token-hardcoded-length"), true);
});

test("visual-only drops a mapped colour literal and keeps an unmapped duration and a lead", () => {
  const source = "<style>a{color:#123456;transition-duration:150ms}</style><span>$12.00</span>";
  const opts = casesFor("token-hardcoded-color").opts;
  const full = lintSources([{ path: "a.html", source }], { ...opts, profile: "full" });
  const visual = lintSources([{ path: "a.html", source }], { ...opts, profile: "visual-only" });
  assert.equal(full.findings.some((f) => f.ruleId === "token-hardcoded-color"), true);
  assert.equal(visual.findings.some((f) => f.ruleId === "token-hardcoded-color"), false);
  assert.equal(visual.findings.some((f) => f.ruleId === "token-hardcoded-duration"), true);
  assert.equal(visual.findings.some((f) => f.ruleId === "opt-tabular-nums-missing"), true);
  const untouched = lintSources([{ path: "a.html", source }], opts);
  assert.deepEqual(untouched.findings.map((f) => f.ruleId).sort(), full.findings.map((f) => f.ruleId).sort());
});

function run(args) {
  const out = mkdtempSync(join(tmpdir(), "prov-profile-"));
  const res = spawnSync(process.execPath, [cli, "lint", ...args, "--out", out, "--quiet"], { cwd: root, encoding: "utf8" });
  return { ...res, out };
}

test("lint --profile visual-only exits 0 without findings, 1 with a blocking finding, and 2 for an unknown profile", () => {
  const dir = mkdtempSync(join(tmpdir(), "prov-profile-src-"));
  writeFileSync(join(dir, "clean.html"), "<p>Hello</p>\n");
  writeFileSync(join(dir, "lead.html"), "<span>$12.00</span>\n");
  writeFileSync(join(dir, "block.css"), "a{transition-duration:150ms}\n");
  const clean = run(["clean.html", "--root", dir, "--profile", "visual-only", "--format", "json"]);
  assert.equal(clean.status, 0, clean.stderr);
  assert.equal(JSON.parse(clean.stdout).findings.length, 0);
  const lead = run(["lead.html", "--root", dir, "--profile", "visual-only", "--format", "json"]);
  assert.equal(lead.status, 0, lead.stderr);
  assert.equal(JSON.parse(lead.stdout).findings.some((f) => f.ruleId === "opt-tabular-nums-missing"), true);
  const block = run(["block.css", "--root", dir, "--profile", "visual-only", "--format", "json"]);
  assert.equal(block.status, 1, block.stderr);
  assert.equal(JSON.parse(block.stdout).findings.some((f) => f.ruleId === "token-hardcoded-duration"), true);
  const bad = run(["clean.html", "--root", dir, "--profile", "nope"]);
  assert.equal(bad.status, 2);
  for (const res of [clean, lead, block, bad]) rmSync(res.out, { recursive: true, force: true });
  rmSync(dir, { recursive: true, force: true });
});
