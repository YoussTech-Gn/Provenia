import { test } from "node:test";
import assert from "node:assert/strict";
import { lintSources } from "../skills/provenia/scripts/lib/lint/engine.mjs";
import { casesFor } from "./helpers/lint-cases.mjs";
import { testCategory } from "./helpers/lint-category.mjs";

testCategory("a11y");

test("a focus-visible rule for the same selector allows outline:none", () => {
  const source = "button:focus{outline:none}button:focus-visible{outline:2px solid #111}";
  const result = lintSources([{ path: "a.css", source }], casesFor("a11y-outline-removed").opts);
  assert.equal(result.findings.some((f) => f.ruleId === "a11y-outline-removed"), false);
});

test("an image with an empty alt is named", () => {
  const result = lintSources([{ path: "a.html", source: "<img alt=\"\" src=\"x\">" }], casesFor("a11y-img-alt-missing").opts);
  assert.equal(result.findings.some((f) => f.ruleId === "a11y-img-alt-missing"), false);
});
