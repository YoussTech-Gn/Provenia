import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { lintSources, verifiedStack } from "../skills/provenia/scripts/lib/lint/engine.mjs";
import { inferSwap } from "../skills/provenia/scripts/lib/lint/stack.mjs";
import { casesFor } from "./helpers/lint-cases.mjs";
import { testCategory } from "./helpers/lint-category.mjs";

testCategory("rn-rtl");

test("swap off is error/certain and an unverified React Native version drops it to a lead", () => {
  const sample = casesFor("rtl-rn-physical");
  const off = lintSources(sample.files, { ...sample.opts, stack: verifiedStack({ swap: "off" }) });
  const finding = off.findings.find((f) => f.ruleId === "rtl-rn-physical");
  assert.equal(finding.severity, "error");
  assert.equal(finding.certainty, "certain");
  assert.equal(finding.factId, "RN-01");
  assert.equal(finding.blocking, false);
  const unknown = lintSources(sample.files, { ...sample.opts, stack: verifiedStack({ swap: "off", rn: "0.70.0" }) });
  const lead = unknown.findings.find((f) => f.ruleId === "rtl-rn-physical");
  assert.equal(lead.certainty, "lead");
  assert.equal(lead.downgraded, true);
});

test("forceRTL inside __DEV__ is not reported", () => {
  const source = "if (__DEV__) { I18nManager.forceRTL(true) }";
  const result = lintSources([{ path: "A.tsx", source }], casesFor("rtl-rn-force-in-prod").opts);
  assert.equal(result.findings.some((f) => f.ruleId === "rtl-rn-force-in-prod"), false);
});

test("I18nManager stubs report off and unknown", () => {
  const off = readFileSync(new URL("./fixtures/rn/lint-nativewind-v4-good/stubs/swap-off-deprecated.js", import.meta.url), "utf8");
  const absent = readFileSync(new URL("./fixtures/rn/lint-nativewind-v4-good/stubs/absent.js", import.meta.url), "utf8");
  assert.equal(inferSwap(off).swapInRtl, "off");
  assert.equal(inferSwap(absent).swapInRtl, "unknown");
});
