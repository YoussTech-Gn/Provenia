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

function corners(source) {
  const opts = casesFor("mobile-touchable-legacy").opts;
  return lintSources([{ path: "A.tsx", source }], opts).findings.filter((f) => f.ruleId === "mobile-continuous-corners");
}

test("mobile-continuous-corners flags a literal radius of 16 or more without continuous corners", () => {
  const sheet = "import {StyleSheet,View} from \"react-native\";\nconst s=StyleSheet.create({c:{borderRadius:20}});\nexport function S(){return <View style={s.c}/>}";
  const hits = corners(sheet);
  assert.equal(hits.length, 1);
  assert.equal(hits[0].certainty, "lead");
  assert.equal(hits[0].severity, "warn");
  assert.equal(hits[0].blocking, false);
  const inline = corners("import {View} from \"react-native\";\nexport function S(){return <View style={{borderRadius:16}}/>}");
  assert.equal(inline.length, 1);
  const arb = corners("export function S(){return <View className=\"rounded-[20px]\"/>}");
  assert.equal(arb.length, 1);
});

test("mobile-continuous-corners stays quiet for capsules, continuous curves, small radii and unknown radii", () => {
  const quiet = [
    "import {StyleSheet,View} from \"react-native\";\nconst s=StyleSheet.create({c:{borderRadius:20,borderCurve:\"continuous\"}});\nexport function S(){return <View style={s.c}/>}",
    "import {StyleSheet,View} from \"react-native\";\nconst s=StyleSheet.create({c:{borderRadius:16,height:32,width:80}});\nexport function S(){return <View style={s.c}/>}",
    "import {StyleSheet,View} from \"react-native\";\nconst s=StyleSheet.create({c:{borderRadius:20,width:40,height:40}});\nexport function S(){return <View style={s.c}/>}",
    "import {StyleSheet,View} from \"react-native\";\nconst s=StyleSheet.create({c:{borderRadius:12}});\nexport function S(){return <View style={s.c}/>}",
    "import {StyleSheet,View} from \"react-native\";\nconst s=StyleSheet.create({c:{borderRadius:radius}});\nexport function S(){return <View style={s.c}/>}",
    "export function S(){return <View className=\"rounded-2xl\"/>}",
    "export function S(){return <View className=\"rounded-[12px]\"/>}",
    "export function S(){return <View className={cardClass}/>}",
    "import {View} from \"react-native\";\nexport function S(){return <View className=\"rounded-[20px]\" style={{borderCurve:\"continuous\"}}/>}",
    "import {View} from \"react-native\";\nexport function S(){return <View className=\"rounded-[20px]\" style={card}/>}",
  ];
  for (const source of quiet) assert.equal(corners(source).length, 0, source);
});

test("StyleSheet beside NativeWind is the token bridge, not a second system", () => {
  const source = "import {StyleSheet,View} from \"react-native\";\nconst s=StyleSheet.create({a:{flex:1}});\nexport function S(){return <View className=\"ms-4\" style={s.a}/>}";
  const result = lintSources([{ path: "A.tsx", source }], { ...casesFor("mobile-second-styling-system").opts, stack: verifiedStack() });
  assert.equal(result.findings.some((f) => f.ruleId === "mobile-second-styling-system"), false);
});
