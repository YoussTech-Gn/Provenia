import { test } from "node:test";
import assert from "node:assert/strict";
import { lintSources } from "../skills/provenia/scripts/lib/lint/engine.mjs";
import { deltaE } from "../skills/provenia/scripts/lib/lint/color.mjs";
import { casesFor } from "./helpers/lint-cases.mjs";
import { testCategory } from "./helpers/lint-category.mjs";

testCategory("tokens");

test("nearest colour uses the OKLab distance of the two hex values", () => {
  const sample = casesFor("token-nearest");
  const result = lintSources(sample.files, sample.opts);
  const nearest = result.findings.find((f) => f.ruleId === "token-nearest");
  const measured = deltaE("#112234", "#112233");
  assert.equal(nearest.nearest.deltaE, Math.round(measured * 100) / 100);
  assert.ok(nearest.nearest.deltaE <= 5);
  assert.equal(nearest.severity, "info");
  assert.equal(nearest.blocking, false);
});

test("a commented 1px optical nudge is not a hardcoded length", () => {
  const source = "import {StyleSheet} from \"react-native\";\nconst s=StyleSheet.create({\n  // optical alignment\n  nudge:{marginTop:1, marginBottom:16}\n});";
  const result = lintSources([{ path: "A.tsx", source }], casesFor("rtl-rn-physical").opts);
  const lengths = result.findings.filter((f) => f.ruleId === "token-hardcoded-length");
  assert.equal(lengths.some((f) => f.snippet === "1" || f.message.includes("marginTop")), false);
  assert.ok(lengths.some((f) => f.message.includes("16") || f.snippet.includes("16")));
});

test("dynamic class arguments are counted and not guessed", () => {
  const source = "export function S(){return <View className={cn(\"ms-4\", flag && \"ml-4\")}/>}";
  const result = lintSources([{ path: "A.tsx", source }], casesFor("nw-physical-class").opts);
  assert.equal(result.limits[0], "1 dynamic className expressions not analysed");
  assert.equal(result.findings.some((f) => f.snippet === "ml-4"), false);
});
