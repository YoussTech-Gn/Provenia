import { test } from "node:test";
import assert from "node:assert/strict";
import { lintSources } from "../skills/provenia/scripts/lib/lint/engine.mjs";
import { containsWord, normalizeArabic } from "../skills/provenia/scripts/lib/lint/rules/slop.mjs";
import { casesFor } from "./helpers/lint-cases.mjs";
import { testCategory } from "./helpers/lint-category.mjs";

testCategory("slop");

test("sample content and a waiver reason suppress placeholder and filler hits", () => {
  const opts = casesFor("slop-placeholder-proof").opts;
  const sample = lintSources([{ path: "a.html", source: "<p data-sample>Lorem</p>" }], opts);
  assert.equal(sample.findings.some((f) => f.ruleId === "slop-placeholder-proof"), false);
  const waived = lintSources([{ path: "a.html", source: "<p data-filler-ok=\"product name\">Urgent</p>" }], opts);
  assert.equal(waived.findings.some((f) => f.ruleId === "copy-filler"), false);
});

test("Arabic filler matching folds alef, diacritics and tatweel", () => {
  assert.equal(normalizeArabic("أإآٱ"), "اااا");
  assert.equal(normalizeArabic("ثَـوري"), "ثوري");
  assert.equal(containsWord("اطلق العنان للمنتج", "أطلق العنان", true), true);
  assert.equal(containsWord("سـلس", "سلس", true), true);
  const opts = casesFor("copy-filler").opts;
  const result = lintSources([{ path: "a.html", source: "<p>اطلق العنان</p>" }], opts);
  assert.ok(result.findings.some((f) => f.ruleId === "copy-filler"));
});

test("a guarded hover transform is not an unguarded hover", () => {
  const source = "@media (hover: hover) and (pointer: fine){a:hover{transform:scale(1.02)}}";
  const result = lintSources([{ path: "a.css", source }], casesFor("slop-glow-halo").opts);
  assert.equal(result.findings.some((f) => f.ruleId === "motion-hover-unguarded"), false);
});
