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

function tabular(files, rn = false) {
  const base = casesFor(rn ? "mobile-touchable-legacy" : "token-hardcoded-color").opts;
  return lintSources(files, base).findings.filter((f) => f.ruleId === "opt-tabular-nums-missing");
}

test("opt-tabular-nums-missing flags static prices, numeric cells and live digits", () => {
  const web = tabular([{
    path: "a.html",
    source: "<span>$12.00</span><td>1,234</td><p aria-live=\"polite\">3 left</p><span role=\"timer\">00:12</span>",
  }]);
  assert.equal(web.length, 4);
  for (const f of web) {
    assert.equal(f.certainty, "lead");
    assert.equal(f.severity, "warn");
    assert.equal(f.blocking, false);
  }
  const rn = tabular([{
    path: "A.tsx",
    source: "import {StyleSheet,Text} from \"react-native\";\nconst s=StyleSheet.create({price:{fontSize:16}});\nexport function S(){return <Text style={s.price}>$12.00</Text>}",
  }], true);
  assert.equal(rn.length, 1);
  assert.equal(rn[0].certainty, "lead");
  assert.equal(rn[0].blocking, false);
});

test("opt-tabular-nums-missing stays quiet when figures are tabular, dynamic, or not a changing number", () => {
  const quiet = [
    ["a.html", "<span class=\"tabular-nums\">$12.00</span>"],
    ["a.html", "<span style=\"font-variant-numeric: tabular-nums\">$12.00</span>"],
    ["a.html", "<div class=\"tabular-nums\"><span>$12.00</span></div>"],
    ["a.html", "<style>.price{font-variant-numeric:tabular-nums}</style><span class=\"price\">$12.00</span>"],
    ["a.html", "<span class=\"price\">$12.00</span>"],
    ["a.html", "<p>Room 12 is ready</p>"],
    ["a.html", "<td>Total</td>"],
    ["a.html", "<p aria-live=\"polite\">Saved</p>"],
    ["A.tsx", "export function S(){return <span>{price}</span>}"],
    ["A.tsx", "export function S(){return <span className={cn(\"text-lg\")}>$12.00</span>}"],
    ["A.tsx", "import {StyleSheet,Text} from \"react-native\";\nconst s=StyleSheet.create({price:{fontSize:16,fontVariant:[\"tabular-nums\"]}});\nexport function S(){return <Text style={s.price}>$12.00</Text>}"],
    ["A.tsx", "import {Text} from \"react-native\";\nexport function S(){return <Text style={{fontVariant:[\"tabular-nums\"]}}>$12.00</Text>}"],
    ["A.tsx", "import {Text} from \"react-native\";\nexport function S(){return <Text style={custom}>$12.00</Text>}"],
    ["A.tsx", "import {Text} from \"react-native\";\nexport function S(){return <Text style={{fontVariant:flag}}>$12.00</Text>}"],
    ["A.tsx", "import {Text} from \"react-native\";\nexport function S(){return <Text>{price}</Text>}"],
  ];
  for (const [path, source] of quiet) {
    const rn = path.endsWith(".tsx") && /react-native/.test(source);
    const hits = tabular([{ path, source }], rn);
    assert.equal(hits.length, 0, source);
  }
});
