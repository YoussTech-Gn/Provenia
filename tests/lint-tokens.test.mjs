import { test } from "node:test";
import assert from "node:assert/strict";
import { lintSources } from "../skills/provenia/scripts/lib/lint/engine.mjs";
import { deltaE } from "../skills/provenia/scripts/lib/lint/color.mjs";
import { parseColor, relativeLuminance } from "../skills/provenia/scripts/lib/color.mjs";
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

function darkElevation(path, source) {
  return lintSources([{ path, source }], casesFor("token-hardcoded-color").opts).findings.filter((f) => f.ruleId === "opt-dark-elevation-flat");
}

test("opt-dark-elevation-flat flags an elevated surface that is not lighter than its base", () => {
  const hits = darkElevation("a.css", ".dark{--surface:#111111;--surface-elevated:#0a0a0a}");
  assert.equal(hits.length, 1);
  assert.equal(hits[0].certainty, "lead");
  assert.equal(hits[0].severity, "warn");
  assert.equal(hits[0].blocking, false);
  const base = Math.round(relativeLuminance(parseColor("#111111")) * 10000) / 10000;
  const elev = Math.round(relativeLuminance(parseColor("#0a0a0a")) * 10000) / 10000;
  assert.ok(elev <= base);
  assert.match(hits[0].message, new RegExp(String(base)));
  assert.match(hits[0].message, new RegExp(String(elev)));
  const media = darkElevation("a.css", "@media (prefers-color-scheme: dark){.card{--bg:#111111;--bg-1:#111111}}");
  assert.equal(media.length, 1);
  const theme = darkElevation("a.css", "[data-theme=\"dark\"]{--surface:#101010;--surface-raised:#101010}");
  assert.equal(theme.length, 1);
  const named = darkElevation("dark.tokens.css", ":root{--surface:#111111;--surface-elevated:#111111}");
  assert.equal(named.length, 1);
  const object = darkElevation("tokens.ts", "export const dark = { surface: \"#111111\", \"surface-elevated\": \"#0a0a0a\" };");
  assert.equal(object.length, 1);
  const json = darkElevation("tokens.json", "{\"dark\":{\"surface\":\"#111111\",\"surface-elevated\":\"#0a0a0a\"}}");
  assert.equal(json.length, 1);
  const preferred = darkElevation("a.css", ".dark{--surface:#222222;--surface-base:#000000;--surface-elevated:#111111}");
  assert.equal(preferred.length, 1);
  const baseOnly = darkElevation("a.css", ".dark{--surface-base:#222222;--surface-overlay:#111111}");
  assert.equal(baseOnly.length, 1);
});

test("opt-dark-elevation-flat stays quiet outside a dark context and for unknown names", () => {
  const quiet = [
    ["a.css", ".dark{--surface:#111111;--surface-elevated:#222222}"],
    ["a.css", ":root{--surface:#ffffff;--surface-elevated:#ffffff}"],
    ["a.css", "@media (prefers-color-scheme: light){.card{--surface:#111111;--surface-elevated:#0a0a0a}}"],
    ["a.css", ".dark{--card:#111111;--card-elevated:#0a0a0a}"],
    ["a.css", ".dark{--surface:var(--ink);--surface-elevated:#0a0a0a}"],
    ["a.css", ".dark{--bg:#111111;--bg-2:#333333}"],
    ["tokens.json", "{\"light\":{\"surface\":\"#ffffff\",\"surface-elevated\":\"#ffffff\"}}"],
    ["tokens.ts", "export const light = { surface: \"#111111\", \"surface-elevated\": \"#0a0a0a\" };"],
  ];
  for (const [path, source] of quiet) assert.equal(darkElevation(path, source).length, 0, source);
});

function optical(path, source, rn = false) {
  const opts = casesFor(rn ? "mobile-touchable-legacy" : "token-hardcoded-color").opts;
  return lintSources([{ path, source }], opts).findings;
}

test("opt-concentric-radius-drift flags a literal nested radius that breaks the padding sum", () => {
  const drift = optical("a.html", "<div style=\"border-radius:24px;padding:8px\"><div style=\"border-radius:20px\"></div></div>");
  const hit = drift.find((f) => f.ruleId === "opt-concentric-radius-drift");
  assert.ok(hit);
  assert.equal(hit.certainty, "lead");
  assert.equal(hit.blocking, false);
  const equal = optical("A.tsx", "import {View} from \"react-native\";\nexport function S(){return <View style={{borderRadius:16,padding:4}}><View style={{borderRadius:16}}/></View>}");
  assert.equal(equal.filter((f) => f.ruleId === "opt-concentric-radius-drift").length, 1);
  const fit = optical("a.html", "<div style=\"border-radius:24px;padding:8px\"><div style=\"border-radius:16px\"></div></div>");
  assert.equal(fit.filter((f) => f.ruleId === "opt-concentric-radius-drift").length, 0);
});

test("opt-concentric-radius-drift stays silent when radius or padding is not a literal", () => {
  const quiet = [
    ["A.tsx", "export function S(){return <div style={{borderRadius:24,padding:8}}><div style={{borderRadius:radius}}/></div>}", false],
    ["A.tsx", "export function S(){return <div style={{borderRadius:24,padding:space}}><div style={{borderRadius:20}}/></div>}", false],
    ["a.html", "<div class=\"outer\"><div class=\"inner\"></div></div>", false],
    ["A.tsx", "import {View} from \"react-native\";\nexport function S(){return <View style={{borderRadius:24,padding:8}}><View><View style={{borderRadius:20}}/></View></View>}", true],
    ["a.html", "<div style=\"border-radius:24px\"><div style=\"border-radius:20px\"></div></div>", false],
  ];
  for (const [path, source, rn] of quiet) {
    assert.equal(optical(path, source, rn).filter((f) => f.ruleId === "opt-concentric-radius-drift").length, 0, source);
  }
});

test("opt-heading-wrap-balance flags an h1 or h2 whose own literal styles omit balance", () => {
  const styled = optical("a.html", "<h1 style=\"font-size:2rem\">Title</h1>");
  const hit = styled.find((f) => f.ruleId === "opt-heading-wrap-balance");
  assert.ok(hit);
  assert.equal(hit.certainty, "lead");
  assert.equal(hit.blocking, false);
  const utility = optical("a.html", "<h2 class=\"text-4xl\">Title</h2>");
  assert.equal(utility.filter((f) => f.ruleId === "opt-heading-wrap-balance").length, 1);
  const ruled = optical("a.html", "<style>h1{font-size:2rem}</style><h1>Title</h1>");
  assert.equal(ruled.filter((f) => f.ruleId === "opt-heading-wrap-balance").length, 1);
  const balanced = optical("a.html", "<h1 class=\"text-balance\">Title</h1>");
  assert.equal(balanced.filter((f) => f.ruleId === "opt-heading-wrap-balance").length, 0);
});

test("opt-heading-wrap-balance stays silent when the heading styles are missing or not literal", () => {
  const quiet = [
    ["a.html", "<h1>Title</h1>"],
    ["a.html", "<h2 style=\"text-wrap:balance\">Title</h2>"],
    ["a.html", "<style>h1{text-wrap:balance}</style><h1>Title</h1>"],
    ["A.tsx", "export function S(){return <h1 className={title}>Title</h1>}"],
    ["A.tsx", "export function S(){return <h1 style={{fontSize:size}}>Title</h1>}"],
    ["a.html", "<h1 class=\"display\">Title</h1>"],
  ];
  for (const [path, source] of quiet) {
    assert.equal(optical(path, source).filter((f) => f.ruleId === "opt-heading-wrap-balance").length, 0, source);
  }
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
