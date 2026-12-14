// SYNTHETIC fixtures. This script draws the clone-guard pairs. They are not
// screenshots of a product, a reference, or a browser.
// identical: the same card twice. recolour: the same rectangles in different hues
// with nearly the same relative luminance. unrelated: that card against a centered block.
import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { decodePng, encodePng } from "../../../skills/provenia/scripts/lib/png.mjs";
import { cloneSimilarity, CLONE_THRESHOLD } from "../../../skills/provenia/scripts/lib/render/clone.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const W = 160;
const H = 120;

function blank(rgb) {
  const data = Buffer.alloc(W * H * 4);
  for (let pixel = 0; pixel < W * H; pixel++) data.set([rgb[0], rgb[1], rgb[2], 255], pixel * 4);
  return data;
}

function rect(data, x, y, w, h, rgb) {
  for (let row = y; row < y + h; row++) for (let col = x; col < x + w; col++) {
    data.set([rgb[0], rgb[1], rgb[2], 255], (row * W + col) * 4);
  }
}

function card(colors) {
  const data = blank(colors.bg);
  rect(data, 0, 0, W, 30, colors.header);
  rect(data, 0, 30, 40, H - 30, colors.sidebar);
  rect(data, 60, 45, 80, 45, colors.card);
  rect(data, 60, 105, 40, 15, colors.button);
  return data;
}

const original = {
  bg: [244, 241, 234],
  header: [11, 58, 91],
  sidebar: [31, 111, 92],
  card: [255, 255, 255],
  button: [224, 122, 61],
};
const recolored = {
  bg: [225, 255, 0],
  header: [0, 0, 207],
  sidebar: [144, 0, 255],
  card: [255, 255, 255],
  button: [0, 153, 255],
};

function png(data) {
  return encodePng({ width: W, height: H, data });
}

const base = card(original);
const unrelated = blank([246, 246, 246]);
rect(unrelated, 40, 30, 80, 60, [17, 17, 17]);
const pairs = {
  "identical-a": base,
  "identical-b": Buffer.from(base),
  "recolour-a": base,
  "recolour-b": card(recolored),
  "unrelated-a": base,
  "unrelated-b": unrelated,
};

const written = {};
for (const [name, data] of Object.entries(pairs)) {
  const bytes = png(data);
  writeFileSync(join(here, `${name}.png`), bytes);
  written[name] = bytes;
}

for (const name of ["identical", "recolour", "unrelated"]) {
  const score = cloneSimilarity(decodePng(written[`${name}-a`]), decodePng(written[`${name}-b`]));
  console.log(`${name} similarity=${score.similarity} palette=${score.palette} hash=${score.hash}`);
}
console.log(`threshold=${CLONE_THRESHOLD}`);
