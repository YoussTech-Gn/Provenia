// Clone guard. Compares a rendered viewport with a reference PNG.
// similarity = 0.35 * palette + 0.65 * hash.
// palette is exp(-mean OKLab Delta E / 20) over k-means families (k=6, seed 1).
// hash is 1 minus the Hamming distance of an 8×8 average hash of relative luminance.
// Non-opaque pixels are composited on white before either signal.
// CLONE_THRESHOLD is calibrated on the SYNTHETIC pairs in tests/fixtures/clone.
// Measured by `node tests/fixtures/clone/make-pairs.mjs`:
// identical 1, recolour 0.8053098590642039, unrelated 0.4136253419952606.
// 0.61 sits between the unrelated score and the recoloured score.
// docs/WEB_RENDER.md records the same run.
// The result is a lead, never blocking: the six small fixture pages under tests/fixtures/web score
// 0.886 to 1.000 against each other, so light, sparse pages exceed the threshold. It becomes a
// blocking check only after it is calibrated on real reference and output pairs.
import { existsSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { UsageError } from "../args.mjs";
import { deltaEOklab, relativeLuminance, srgbToOklab } from "../color.mjs";
import { sha256 } from "../hash.mjs";
import { kmeans } from "../kmeans.mjs";
import { decodePng } from "../png.mjs";

export const CLONE_CHECK = "render-reference-clone";
export const PALETTE_WEIGHT = 0.35;
export const HASH_WEIGHT = 0.65;
const PALETTE_SCALE = 20;
const MAX_SAMPLES = 20000;

export const CLONE_THRESHOLD = 0.61;

function composite(data, index) {
  const alpha = data[index + 3] / 255;
  return [0, 1, 2].map((channel) => (data[index + channel] / 255) * alpha + (1 - alpha));
}

function sampleOklab(image) {
  const count = image.width * image.height;
  const stride = Math.max(1, Math.ceil(count / MAX_SAMPLES));
  const points = [];
  for (let pixel = 0; pixel < count; pixel += stride) points.push(srgbToOklab(composite(image.data, pixel * 4)));
  return points;
}

function paletteSimilarity(a, b) {
  const left = kmeans(sampleOklab(a), { k: 6 });
  const right = kmeans(sampleOklab(b), { k: 6 });
  const directed = (from, to) => {
    const total = from.reduce((sum, cluster) => sum + cluster.count, 0);
    let weighted = 0;
    for (const cluster of from) {
      let best = Infinity;
      for (const other of to) best = Math.min(best, deltaEOklab(cluster.center, other.center));
      weighted += (cluster.count / total) * best;
    }
    return weighted;
  };
  return Math.exp(-((directed(left, right) + directed(right, left)) / 2) / PALETTE_SCALE);
}

function averageHash(image) {
  const cols = 8;
  const rows = 8;
  const sums = new Float64Array(cols * rows);
  const counts = new Float64Array(cols * rows);
  for (let y = 0; y < image.height; y++) {
    const gy = Math.min(rows - 1, Math.floor((y * rows) / image.height));
    for (let x = 0; x < image.width; x++) {
      const gx = Math.min(cols - 1, Math.floor((x * cols) / image.width));
      const slot = gy * cols + gx;
      sums[slot] += relativeLuminance(composite(image.data, (y * image.width + x) * 4));
      counts[slot] += 1;
    }
  }
  const cells = Array.from(sums, (sum, index) => sum / counts[index]);
  const mean = cells.reduce((sum, value) => sum + value, 0) / cells.length;
  let bits = 0n;
  cells.forEach((value, index) => { if (value >= mean) bits |= 1n << BigInt(index); });
  return bits;
}

function hashSimilarity(a, b) {
  const diff = averageHash(a) ^ averageHash(b);
  let bits = 0;
  for (let index = 0; index < 64; index++) if ((diff >> BigInt(index)) & 1n) bits++;
  return 1 - bits / 64;
}

export function cloneSimilarity(reference, shot) {
  const palette = paletteSimilarity(reference, shot);
  const hash = hashSimilarity(reference, shot);
  return { similarity: PALETTE_WEIGHT * palette + HASH_WEIGHT * hash, palette, hash };
}

export function referenceCloneCheck(reference, shot, { refId, width }) {
  const parts = cloneSimilarity(reference, shot);
  const fail = parts.similarity > CLONE_THRESHOLD;
  return {
    id: CLONE_CHECK,
    status: fail ? "FAIL" : "PASS",
    blocking: false,
    certainty: "lead",
    evidence: {
      refId, width, threshold: CLONE_THRESHOLD, ...parts,
      method: "0.35 * OKLab k-means palette similarity + 0.65 * 8x8 average-hash similarity; non-opaque pixels composited on white",
    },
  };
}

export function loadCompareReference(root, id) {
  if (!/^[A-Za-z0-9_.-]+$/.test(id ?? "")) throw new UsageError("--compare-ref needs a reference id");
  const manifestPath = join(root, ".provenia/refs.json");
  if (!existsSync(manifestPath)) throw new UsageError(`unknown reference ${id}: .provenia/refs.json is missing`);
  let manifest;
  try { manifest = JSON.parse(readFileSync(manifestPath, "utf8")); } catch { throw new UsageError("invalid refs.json"); }
  if (!manifest || !Array.isArray(manifest.refs)) throw new UsageError("refs.json must contain a refs array");
  const entry = manifest.refs.find((item) => item.id === id);
  if (!entry) throw new UsageError(`unknown reference ${id}`);
  if (!entry.path) throw new UsageError(`reference ${id} has no stored image; ref add a local PNG before --compare-ref`);
  const file = resolve(root, entry.path);
  if (!existsSync(file)) throw new UsageError(`reference ${id} image is missing: ${entry.path}`);
  const bytes = readFileSync(file);
  if (entry.sha256 && entry.sha256 !== sha256(bytes)) throw new UsageError(`reference ${id} file does not match its recorded sha256`);
  let image;
  try { image = decodePng(bytes); } catch (error) { throw new UsageError(`reference ${id} is not a PNG this command can read: ${error.message}`); }
  if (entry.cssWidth !== undefined && (!Number.isInteger(entry.cssWidth) || entry.cssWidth < 1 || entry.cssWidth > 10000)) {
    throw new UsageError(`reference ${id} needs an integer cssWidth from 1 to 10000 for --compare-ref`);
  }
  const width = entry.cssWidth ?? image.width;
  if (!Number.isInteger(width) || width < 1 || width > 10000) throw new UsageError(`reference ${id} width must be an integer CSS pixel width from 1 to 10000`);
  return { id, image, width, sha256: sha256(bytes) };
}
