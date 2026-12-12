import { test } from "node:test";
import assert from "node:assert/strict";
import { lintSources } from "../skills/provenia/scripts/lib/lint/engine.mjs";
import { casesFor } from "./helpers/lint-cases.mjs";
import { testCategory } from "./helpers/lint-category.mjs";

testCategory("rtl");

test("logical properties produce no physical RTL findings", () => {
  const result = lintSources([{ path: "a.css", source: "a{margin-inline-start:var(--s);text-align:start}" }], casesFor("rtl-text-align-physical").opts);
  assert.equal(result.findings.some((f) => f.ruleId.startsWith("rtl-physical") || f.ruleId === "rtl-text-align-physical"), false);
});

test("rtl-only rules become non-blocking leads when rtl is off", () => {
  const sample = casesFor("rtl-physical-margin-padding");
  const result = lintSources(sample.files, { ...sample.opts, rtl: false });
  const finding = result.findings.find((f) => f.ruleId === "rtl-physical-margin-padding");
  assert.equal(finding.certainty, "lead");
  assert.equal(finding.blocking, false);
  assert.equal(finding.downgraded, true);
});
