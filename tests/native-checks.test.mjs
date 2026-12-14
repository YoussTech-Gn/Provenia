import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { parseUiTree } from "../skills/provenia/scripts/lib/render/uitree.mjs";
import { checks, parseInsets } from "../skills/provenia/scripts/lib/render/native-checks.mjs";

const xml = readFileSync(new URL("./fixtures/android/tree.xml", import.meta.url), "utf8");
const bars = "InsetsSource: type=statusBars frame=[0,0][200,20] visible=true\nInsetsSource: type=navigationBars frame=[0,140][200,160] visible=true";
const width = 200, height = 160;
function image({ rtl = false, dark = false, foreground = dark ? 255 : 0, inkEdge = false } = {}) {
  const data = Buffer.alloc(width * height * 4, 255);
  if (dark) for (let i = 0; i < data.length; i += 4) data.fill(0, i, i + 3);
  const x1 = rtl ? 147 : 20, x2 = rtl ? (inkEdge ? 190 : 183) : 47;
  for (let y = 54; y < 65; y++) {
    for (let x = x1; x < x2; x++) data.fill(foreground, (y * width + x) * 4, (y * width + x) * 4 + 3);
  }
  return { width, height, data };
}
const screen = (tree = xml, png = image()) => ({ nodes: parseUiTree(tree), image: png, width, height, density: 160, insets: parseInsets(bars) });
const baseline = () => screen();
const scaled = () => screen(xml.replaceAll("[70,90]", "[76,96]"));
const rtlTree = xml.replaceAll("[10,30][70,90]", "[130,30][190,90]").replace("Save &amp; close", "حفظ");
const rtlScreen = () => screen(rtlTree, image({ rtl: true }));
const darkScreen = () => screen(xml, image({ dark: true }));
const audit = (id, ...args) => checks[id](...args).status;

test("synthetic hierarchy parses clickable descendants, XML references and signed coordinates", () => {
  const tree = parseUiTree(xml.replace("[0,0][200,160]", "[-1,0][200,160]"));
  assert.deepEqual(tree[0].bounds, [-1, 0, 200, 160]);
  assert.equal(tree[2].text, "Save & close");
  assert.equal(tree[2].parent, 1);
  assert.equal(tree[1].clickable, true);
  assert.throws(() => parseUiTree(xml.replace("</hierarchy>", "")));
  assert.throws(() => parseUiTree(xml.replace('clickable="true"', 'clickable="true" bounds="invalid"')));
});

test("system bar insets require readable, explicitly visible frames for both bar types", () => {
  assert.deepEqual(parseInsets(bars), [[0, 0, 200, 20], [0, 140, 200, 160]]);
  assert.deepEqual(parseInsets(bars.replaceAll("visible=true", "visible=false")), []);
  assert.equal(parseInsets("unrecognized"), null);
});

for (const [id, pass, fail] of [
  ["mobile-target-size", () => [baseline()], () => [screen(xml.replaceAll("[70,90]", "[42,62]"))]],
  ["mobile-safe-area", () => [baseline()], () => [screen(xml.replaceAll("[10,30]", "[10,15]"))]],
  ["mobile-overflow-x", () => [baseline()], () => [screen(xml.replace("[200,160]", "[201,160]"))]],
  ["mobile-a11y-name", () => [baseline()], () => [screen(xml.replace("Save &amp; close", ""))]],
  ["mobile-font-scale-overflow", () => [scaled(), baseline()], () => [screen(xml.replace("Save &amp; close", "")), baseline()]],
  ["mobile-contrast-light", () => [baseline()], () => [screen(xml, image({ foreground: 170 }))]],
  ["mobile-contrast-dark", () => [darkScreen()], () => [screen(xml, image({ dark: true, foreground: 60 }))]],
  ["mobile-dark-applied", () => [darkScreen(), baseline()], () => [baseline(), baseline()]],
  ["mobile-rtl-not-applied", () => [rtlScreen(), baseline()], () => [baseline(), baseline()]],
  ["mobile-rtl-mirror", () => {
    const repeated = (tree) => tree.replace("</hierarchy>", Array.from({ length: 4 }, (_, i) =>
      tree.match(/<node package="com.example.fixture" resource-id="label"[^>]+\/>/)[0].replace('resource-id="label"', `resource-id="label-${i}"`)).join("") + "</hierarchy>");
    return [screen(repeated(rtlTree), image({ rtl: true })), screen(repeated(xml))];
  }, () => [rtlScreen(), { ...baseline(), nodes: rtlScreen().nodes }]],
  ["mobile-rtl-ink-edge", () => [rtlScreen()], () => [screen(rtlTree, image({ rtl: true, inkEdge: true }))]],
]) {
  test(`${id} evaluates positive and negative synthetic evidence`, () => {
    assert.equal(audit(id, ...pass()), "PASS");
    assert.equal(audit(id, ...fail()), "FAIL");
  });
}

test("unreadable safe area, unsampled ink and unchanged font geometry stay SKIPPED", () => {
  assert.equal(audit("mobile-safe-area", { ...baseline(), insets: null }), "SKIPPED");
  assert.equal(audit("mobile-contrast-light", screen(xml, image({ foreground: 255 }))), "SKIPPED");
  assert.equal(audit("mobile-font-scale-overflow", baseline(), baseline()), "SKIPPED");
});
