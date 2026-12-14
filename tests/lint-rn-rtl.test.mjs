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

// P0-4: the directional-icon rule is decided per element, never by a file-wide mention.
const iconHits = (source) => lintSources([{ path: "A.tsx", source }], casesFor("rtl-rn-directional-icon").opts).findings.filter((f) => f.ruleId === "rtl-rn-directional-icon");

test("P0-4: an unrelated rtl: class in the file does not silence the icon rule", () => {
  const src = 'import { ChevronRight } from "lucide-react-native";\nexport function S(){return (\n  <View className="rtl:p-2">\n    <ChevronRight/>\n  </View>\n)}';
  const hits = iconHits(src);
  assert.equal(hits.length, 1);
  assert.equal(hits[0].line, 4, "reports the usage line, not the import");
});

test("P0-4: scaleX on the icon or on a wrapper is mirror evidence", () => {
  assert.equal(iconHits("export function S(){return <ChevronRight style={{transform:[{scaleX: isRTL ? -1 : 1}]}}/>}").length, 0);
  assert.equal(iconHits("export function S(){return <View style={{transform:[{scaleX:-1}]}}><ChevronRight/></View>}").length, 0);
  assert.equal(iconHits("export function S(){return <ChevronRight className=\"rtl:-scale-x-100\"/>}").length, 1, "rtl: never counts as proof");
});

test("P0-4: a file-level isRTL mention far from the icon does not count", () => {
  const src = "const isRTL = I18nManager.isRTL;\nexport function S(){return <ChevronRight/>}";
  assert.equal(iconHits(src).length, 1);
});

test("P0-4: Ionicons chevron-forward is flagged on its own line", () => {
  const src = 'import { Ionicons } from "@expo/vector-icons";\n\nexport function S(){return (\n  <Ionicons name="chevron-forward" size={20}/>\n)}';
  const hits = iconHits(src);
  assert.equal(hits.length, 1);
  assert.equal(hits[0].line, 4);
  assert.equal(hits[0].column, 3);
});

test("P0-4: two unmirrored icons are two findings", () => {
  const src = "export function S(){return (<View>\n<ChevronRight/>\n<ArrowLeft/>\n</View>)}";
  assert.deepEqual(iconHits(src).map((f) => f.line), [2, 3]);
});

// P0-5: inline style={{…}} findings carry the real line and column of the key.
test("P0-5: inline style object keys report their own line and column", () => {
  const src = [
    'import { View } from "react-native";', "", "", "", "", "", "", "",
    "export function A() {",
    "  return <View style={{",
    "    marginLeft: 8,",
    "    paddingRight: 4 }}/>;",
    "}",
  ].join("\n");
  const hits = lintSources([{ path: "A.tsx", source: src }], casesFor("rtl-rn-physical").opts).findings.filter((f) => f.ruleId === "rtl-rn-physical");
  assert.deepEqual(hits.map((f) => [f.line, f.column]), [[11, 5], [12, 5]]);
});

test("P0-5: StyleSheet.create positions are unchanged", () => {
  const src = 'import {StyleSheet} from "react-native";\nconst s = StyleSheet.create({\n  b: {\n    marginLeft: 8 }\n});';
  const hits = lintSources([{ path: "A.tsx", source: src }], casesFor("rtl-rn-physical").opts).findings.filter((f) => f.ruleId === "rtl-rn-physical");
  assert.deepEqual(hits.map((f) => [f.line, f.column]), [[4, 5]]);
});
