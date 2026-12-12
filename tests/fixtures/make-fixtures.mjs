// Original fixtures. Regenerate: node tests/fixtures/make-fixtures.mjs
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { encodePng } from "../../skills/provenia/scripts/lib/png.mjs";
import { parseColor, srgbToOklab, srgbToLab, deltaEOklab, deltaE76 } from "../../skills/provenia/scripts/lib/color.mjs";
import { measureContrast } from "../../skills/provenia/scripts/cmd/contrast.mjs";
import { stableStringify } from "../../skills/provenia/scripts/lib/hash.mjs";

const here = dirname(fileURLToPath(import.meta.url)), out = join(here, "png");
mkdirSync(out, { recursive: true });
export const fixture = (width, height, sample) => {
  const data = Buffer.alloc(width * height * 4);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) data.set(sample(x, y), (y * width + x) * 4);
  return { width, height, data };
};
const rgba = (hex) => parseColor(hex).map((v) => Math.round(v * 255));
const green = "#1F6F5C", splitColors = [green, "#6040A0", "#FFBB22"];
const boxes = Array.from({ length: 5 }, (_, i) => [8 + i * 32, 16, 16, 16]);
const images = {
  "flat.png": fixture(80, 80, () => rgba(green)),
  "edge.png": fixture(80, 80, (x) => rgba(x < 30 ? "#000000" : "#FFFFFF")),
  "antialias.png": fixture(80, 80, (x) => x === 30 ? [128, 128, 128, 255] : rgba(x < 30 ? "#000000" : "#FFFFFF")),
  "split.png": fixture(100, 100, (x) => rgba(splitColors[x < 50 ? 0 : x < 80 ? 1 : 2])),
  "boxes.png": fixture(200, 64, (x, y) => rgba(boxes.some(([bx, by, w, h]) => x >= bx && x < bx + w && y >= by && y < by + h) ? green : "#FFFFFF")),
};
for (const [name, image] of Object.entries(images)) writeFileSync(join(out, name), encodePng(image));
const pairs = [[green, "#FFFFFF"], ["#767676", "#FFFFFF"], ["#000000", "#FFFFFF"], ["#FFFFFF", "#FFFFFF"]];
const inputs = ["#000000", "#FFFFFF", "#FF0000", "#00FF00", "#0000FF", green];
const expected = {
  generator: "node tests/fixtures/make-fixtures.mjs",
  flat: { color: green, width: images["flat.png"].width, height: images["flat.png"].height, inset: 1, region: [10, 10, 40, 40], n: (40 - 2) ** 2 },
  split: { colors: splitColors, denominator: images["split.png"].width * images["split.png"].height,
    counts: splitColors.map((hex) => { const bytes = rgba(hex), image = images["split.png"]; let count = 0; for (let p = 0; p < image.data.length; p += 4) if (image.data.subarray(p, p + 4).equals(Buffer.from(bytes))) count++; return count; }) },
  boxes, gap: boxes[1][0] - boxes[0][0] - boxes[0][2],
  contrast: pairs.map(([fg, bg]) => measureContrast(fg, bg)),
  thresholdBoundary: measureContrast("rgb(118.7 118.7 118.7)", "#fff"),
  colors: inputs.map((hex) => ({ hex, oklab: srgbToOklab(parseColor(hex)), lab: srgbToLab(parseColor(hex)) })),
  distance: { oklab: deltaEOklab(srgbToOklab(parseColor(inputs[0])), srgbToOklab(parseColor(inputs[1]))), lab: deltaE76(srgbToLab(parseColor(inputs[0])), srgbToLab(parseColor(inputs[1]))) },
};
writeFileSync(join(here, "measurement-expected.json"), stableStringify(expected) + "\n");
console.log(stableStringify(expected));
