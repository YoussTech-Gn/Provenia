import { test } from "node:test";
import assert from "node:assert/strict";
import { lintSources, verifiedStack } from "../skills/provenia/scripts/lib/lint/engine.mjs";
import { classify } from "../skills/provenia/scripts/lib/lint/classnames.mjs";
import { casesFor } from "./helpers/lint-cases.mjs";
import { testCategory } from "./helpers/lint-category.mjs";

testCategory("nativewind");

test("class names split variants and classify physical utilities", () => {
  const info = classify("dark:hover:ml-4");
  assert.deepEqual(info.variants, ["dark", "hover"]);
  assert.equal(info.base, "ml-4");
  assert.equal(info.nwPhysical, true);
  assert.equal(info.replacement, "ms-4");
  assert.equal(info.pixels, 16);
  assert.equal(classify("card").physical, false);
});

test("an unverified NativeWind version downgrades a fact-backed finding to a lead", () => {
  const sample = casesFor("nw-text-start-unsupported");
  const verified = lintSources(sample.files, sample.opts);
  const certain = verified.findings.find((f) => f.ruleId === "nw-text-start-unsupported");
  assert.equal(certain.certainty, "certain");
  assert.equal(certain.factId, "NW-04");
  const other = lintSources(sample.files, { ...sample.opts, stack: verifiedStack({ nativewind: "9.9.9", major: 9 }) });
  const lead = other.findings.find((f) => f.ruleId === "nw-text-start-unsupported");
  assert.equal(lead.certainty, "lead");
  assert.equal(lead.downgraded, true);
  assert.match(lead.message, /NW-04/);
});

test("start and end insets are quiet when the New Architecture is on", () => {
  const result = lintSources(
    [{ path: "A.tsx", source: "export function S(){return <View className=\"start-2\"/>}" }],
    { ...casesFor("nw-start-end-inset-newarch").opts, stack: verifiedStack({ newArch: true }) },
  );
  assert.equal(result.findings.some((f) => f.ruleId === "nw-start-end-inset-newarch"), false);
});

test("a dark: partner satisfies nw-color-no-dark-pair", () => {
  const result = lintSources(
    [{ path: "A.tsx", source: "export function S(){return <View className=\"bg-white dark:bg-slate-900\"/>}" }],
    casesFor("nw-color-no-dark-pair").opts,
  );
  assert.equal(result.findings.some((f) => f.ruleId === "nw-color-no-dark-pair"), false);
});
