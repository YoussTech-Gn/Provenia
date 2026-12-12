import { test } from "node:test";
import assert from "node:assert/strict";
import { lintSources } from "../skills/provenia/scripts/lib/lint/engine.mjs";
import { casesFor } from "./helpers/lint-cases.mjs";
import { testCategory } from "./helpers/lint-category.mjs";

testCategory("motion");

test("prefers-reduced-motion anywhere clears the missing-reduced finding", () => {
  const files = [
    { path: "a.css", source: "a{animation:pop 1s}@keyframes pop{from{opacity:0}to{opacity:1}}" },
    { path: "b.css", source: "@media (prefers-reduced-motion: reduce){a{animation:none}}" },
  ];
  const result = lintSources(files, casesFor("motion-reduced-missing").opts);
  assert.equal(result.findings.some((f) => f.ruleId === "motion-reduced-missing"), false);
});

test("scale(0) outside a from keyframe is not motion-scale-zero", () => {
  const result = lintSources([{ path: "a.css", source: "a{transform:scale(0)}" }], casesFor("motion-scale-zero").opts);
  assert.equal(result.findings.some((f) => f.ruleId === "motion-scale-zero"), false);
});
