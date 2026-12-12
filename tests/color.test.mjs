import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { join } from "node:path";
import { parseColor, toHex, srgbToLinear, linearToSrgb, relativeLuminance, contrastRatio, composite, srgbToOklab, oklabToSrgb, srgbToLab, deltaEOklab, deltaE76 } from "../skills/provenia/scripts/lib/color.mjs";
import { expected, root } from "./measurement-helpers.mjs";

test("hex lengths preserve alpha, and RGB/HSL syntax agrees", () => {
  for (const [short, long] of [["#123", "#112233"], ["#1234", "#11223344"], ["#ABCDEF80", "rgba(171,205,239,0.5019607843137255)"]]) assert.deepEqual(parseColor(short), parseColor(long));
  assert.equal(toHex(parseColor("#1234"), true), "#11223344");
  for (const s of ["rgb(255,0,0)", "rgb(100% 0% 0%)", "hsl(0,100%,50%)", "hsla(1turn 100% 50% / 100%)"]) assert.deepEqual(parseColor(s), parseColor("#FF0000"));
  assert.deepEqual(parseColor("rgba(0 0 0 / 50%)"), [0, 0, 0, 0.5]);
  for (const s of ["#12", "#xyz", "rgb(1,2)", "rgb(1,,2)", "rgb(1 2 nope)", "hsl(1 2 3)", "rgb(1,2,3/4)", "red", ""]) assert.throws(() => parseColor(s));
});
test("transfer functions and OKLab round-trip the entire byte channel range", () => {
  for (let i = 0; i <= 255; i++) {
    const v = i / 255;
    assert.ok(Math.abs(linearToSrgb(srgbToLinear(v)) - v) < 1e-12);
    const rgb = [v, (255 - i) / 255, ((i * 7) % 256) / 255], lab = srgbToOklab(rgb), back = oklabToSrgb(lab);
    assert.ok(back.every((c, channel) => Math.abs(c - rgb[channel]) < 2e-6));
    assert.equal(toHex(back), toHex(rgb));
  }
  for (const row of expected.colors) {
    assert.ok(srgbToOklab(parseColor(row.hex)).every((v, i) => Math.abs(v - row.oklab[i]) < 1e-10));
    assert.ok(srgbToLab(parseColor(row.hex)).every((v, i) => Math.abs(v - row.lab[i]) < 1e-10));
  }
});
test("WCAG luminance identities, symmetry, and generated expected distances", () => {
  for (const pair of expected.contrast) {
    const fg = parseColor(pair.foreground), bg = parseColor(pair.background);
    assert.ok(Math.abs(contrastRatio(fg, bg) - pair.ratio_exact) < 1e-12);
    assert.equal(contrastRatio(fg, bg), contrastRatio(bg, fg));
  }
  assert.equal(relativeLuminance(parseColor("#000")), 0);
  assert.equal(contrastRatio(parseColor("#fff"), parseColor("#fff")), 1);
  assert.equal(deltaEOklab(expected.colors[0].oklab, expected.colors[1].oklab), expected.distance.oklab);
  assert.equal(deltaE76(expected.colors[0].lab, expected.colors[1].lab), expected.distance.lab);
  const half = composite(parseColor("rgba(0 0 0 / 50%)"), parseColor("#fff"));
  assert.deepEqual(half, [0.5, 0.5, 0.5, 1]);
  assert.deepEqual(composite([1, 0, 0, 0], [0, 0, 1, 0]), [0, 0, 0, 0]);
});
test("contrast results independently agree with the unchanged Python helper", () => {
  const python = process.platform === "win32" ? "python" : "python3";
  for (const row of expected.contrast) {
    const run = spawnSync(python, [join(root, "skills/provenia/scripts/wcag_contrast.py"), row.foreground, row.background], { encoding: "utf8" });
    assert.equal(run.status, 0, run.stderr);
    const result = JSON.parse(run.stdout).results[0];
    for (const field of ["ratio", "aa_text", "aaa_text", "aa_non_text"]) assert.equal(row[field], result[field]);
    assert.ok(Math.abs(row.ratio_exact - result.ratio_exact) < 1e-12);
  }
});
