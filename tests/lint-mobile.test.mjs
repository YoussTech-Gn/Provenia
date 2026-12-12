import { test } from "node:test";
import assert from "node:assert/strict";
import { lintSources, verifiedStack } from "../skills/provenia/scripts/lib/lint/engine.mjs";
import { casesFor } from "./helpers/lint-cases.mjs";
import { testCategory } from "./helpers/lint-category.mjs";

testCategory("mobile");

test("maxFontSizeMultiplier below 1.3 is a lead and 1.3 is quiet", () => {
  const opts = casesFor("mobile-font-scaling-disabled").opts;
  const low = lintSources([{ path: "A.tsx", source: "export function S(){return <Text maxFontSizeMultiplier={1.2}>مرحبا</Text>}" }], opts);
  const finding = low.findings.find((f) => f.ruleId === "mobile-font-scaling-disabled");
  assert.equal(finding.certainty, "lead");
  assert.equal(finding.severity, "warn");
  assert.equal(finding.blocking, false);
  const ok = lintSources([{ path: "A.tsx", source: "export function S(){return <Text maxFontSizeMultiplier={1.3}>مرحبا</Text>}" }], opts);
  assert.equal(ok.findings.some((f) => f.ruleId === "mobile-font-scaling-disabled"), false);
});

test("safe-area usage and a compensating hitSlop silence the static mobile leads", () => {
  const opts = casesFor("mobile-safearea-magic-padding").opts;
  const padded = lintSources([{ path: "A.tsx", source: "import {useSafeAreaInsets} from \"react-native-safe-area-context\";\nexport function Screen(){ const i=useSafeAreaInsets(); return <View style={{paddingTop:44}}/> }" }], opts);
  assert.equal(padded.findings.some((f) => f.ruleId === "mobile-safearea-magic-padding"), false);
  const target = lintSources([{ path: "A.tsx", source: "export function S(){return <Pressable className=\"w-8 h-8\" hitSlop={{top:8,bottom:8,left:8,right:8}}><Text>ا</Text></Pressable>}" }], opts);
  assert.equal(target.findings.some((f) => f.ruleId === "mobile-touch-target-static"), false);
});

test("StyleSheet beside NativeWind is the token bridge, not a second system", () => {
  const source = "import {StyleSheet,View} from \"react-native\";\nconst s=StyleSheet.create({a:{flex:1}});\nexport function S(){return <View className=\"ms-4\" style={s.a}/>}";
  const result = lintSources([{ path: "A.tsx", source }], { ...casesFor("mobile-second-styling-system").opts, stack: verifiedStack() });
  assert.equal(result.findings.some((f) => f.ruleId === "mobile-second-styling-system"), false);
});
