import { writeFileSync } from "node:fs";
import { dirname, join, extname } from "node:path";
import { parseArgs, parseNamedNumbers, UsageError } from "../lib/args.mjs";
import { createEnvelope, addMeasurement, addCheck, skipAll, EXIT } from "../lib/envelope.mjs";
import { sha256 } from "../lib/hash.mjs";
import { decodePng } from "../lib/png.mjs";
import { srgbToOklab, oklabToSrgb, toHex, deltaEOklab } from "../lib/color.mjs";
import { kmeans } from "../lib/kmeans.mjs";
import { emit, readInput, usageOperation } from "../lib/measurement-io.mjs";

// Quantiles use linear interpolation at (n-1)*q; even medians average two values.
export function quantile(values, q) {
  const sorted = [...values].sort((a, b) => a - b), index = (sorted.length - 1) * q;
  const lo = Math.floor(index), hi = Math.ceil(index);
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (index - lo);
}
const tidy = (v) => Math.round(v * 1e9) / 1e9;
const xml = (s) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" }[c]));
function rect(values, width, height) {
  const [x, y, w, h] = values;
  if (values.length !== 4 || !values.every(Number.isSafeInteger) || x < 0 || y < 0 || w < 1 || h < 1 || x + w > width || y + h > height) throw new UsageError("region must be integer x,y,w,h, positive size and inside image bounds");
  return values;
}
function numeric(text, name, { integer = false, min = Number.MIN_VALUE, max = Infinity } = {}) {
  const n = Number(text);
  if (!Number.isFinite(n) || n < min || n > max || (integer && !Number.isSafeInteger(n))) throw new UsageError(`invalid --${name}`);
  return n;
}
export async function main(argv) {
  // --k is the documented long flag; map its spelling locally because shared args
  // requires multi-character spec keys. Do not rewrite values or shared exports.
  const normalized = argv.map((s) => s === "--k" ? "--clusters" : s.startsWith("--k=") ? `--clusters=${s.slice(4)}` : s);
  const { flags, positionals } = parseArgs(normalized, {
    ref: { type: "string" }, color: { type: "string", multiple: true }, area: { type: "string", multiple: true },
    box: { type: "string", multiple: true }, repeat: { type: "string", multiple: true }, palette: { type: "boolean" },
    clusters: { type: "string", default: "8" }, mask: { type: "string", multiple: true },
    scale: { type: "string" }, "css-width": { type: "string" }, inset: { type: "string", default: "1" },
    annotate: { type: "boolean" }, backend: { type: "string", default: "auto" },
  });
  if (positionals.length !== 1 || !flags.ref?.trim()) throw new UsageError("measure-image needs one image and --ref <id>");
  if (!["auto", "none", "cdp", "playwright"].includes(flags.backend)) throw new UsageError("invalid --backend");
  if (flags.scale != null && flags["css-width"] != null) throw new UsageError("use --scale or --css-width, not both");
  const inset = numeric(flags.inset, "inset", { integer: true, min: 0 });
  const k = numeric(flags.clusters, "k", { integer: true, min: 1, max: 256 });
  const path = positionals[0], bytes = readInput(path);
  const env = createEnvelope({ tool: "measure-image", argv, target: path, surface: "none", inputs: [{ path, sha256: sha256(bytes) }],
    limits: ["Image samples are interpreted as sRGB; embedded color profiles are not applied."] });
  if (extname(path).toLowerCase() !== ".png" && !bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) {
    // Browser decoding is a separate backend capability, absent from this baseline.
    env.limits.push("Non-PNG decoding requires a browser image adapter, which is not available in this build.");
    skipAll(env, ["image-decode"], "format-needs-browser");
    emit(env, flags, "measure-image.json"); return EXIT.NO_CAPABILITY;
  }
  const image = usageOperation(() => decodePng(bytes)), { width, height, data } = image;
  const scale = flags.scale != null ? numeric(flags.scale, "scale") : flags["css-width"] != null ? numeric(flags["css-width"], "css-width") / width : null;
  if (scale == null) env.limits.push("scale unknown");
  const named = (text) => { const item = parseNamedNumbers(text, 4); rect(item.values, width, height); return item; };
  const colors = (flags.color ?? []).map(named), boxes = (flags.box ?? []).map(named), areas = (flags.area ?? []).map(named);
  const repeats = (flags.repeat ?? []).map((text) => {
    const eq = text.indexOf("="), name = text.slice(0, eq);
    if (eq < 1 || !/^[A-Za-z0-9_.-]+$/.test(name)) throw new UsageError("repeat must be name=x,y,w,h;x,y,w,h;...");
    const values = text.slice(eq + 1).split(";").map((s) => named(`${name}=${s}`).values);
    if (values.length < 2) throw new UsageError("repeat needs at least two boxes");
    return { name, values };
  });
  const masks = (flags.mask ?? []).map((text) => rect(parseNamedNumbers(`mask=${text}`, 4).values, width, height));
  const masked = new Uint8Array(width * height);
  for (const [x, y, w, h] of masks) for (let row = y; row < y + h; row++) masked.fill(1, row * width + x, row * width + x + w);
  let denominator = 0;
  for (let p = 0; p < masked.length; p++) if (!masked[p]) denominator++;
  if (!denominator) throw new UsageError("mask excludes every pixel");
  const source = (region) => ({ ref: flags.ref, sha256: env.run.inputs[0].sha256, ...(region ? { region } : {}), ...(masks.length ? { masks } : {}) });
  const pixel = (p) => {
    if (data[p * 4 + 3] !== 255) throw new UsageError("backdrop required for translucent image pixels; flatten the image or mask those pixels");
    return srgbToOklab([data[p * 4] / 255, data[p * 4 + 1] / 255, data[p * 4 + 2] / 255]);
  };
  const rectangles = [];
  for (const { name, values } of colors) {
    const [x, y, w, h] = values;
    if (w - 2 * inset < 4 || h - 2 * inset < 4) throw new UsageError("color region must be at least 4x4 pixels after inset");
    const points = [];
    for (let row = y + inset; row < y + h - inset; row++) for (let col = x + inset; col < x + w - inset; col++) {
      const p = row * width + col; if (!masked[p]) points.push(pixel(p));
    }
    if (!points.length) throw new UsageError("color region contains no unmasked pixels");
    const median = [0, 1, 2].map((c) => quantile(points.map((p) => p[c]), 0.5));
    const distances = points.map((p) => deltaEOklab(p, median)), p90 = quantile(distances, 0.9);
    const flat = p90 <= 3;
    addMeasurement(env, { kind: "color", name, value: toHex(oklabToSrgb(median)), unit: "hex", class: flat ? "MEASURED" : "INFERRED",
      ...(!flat ? { reason: "region-not-flat" } : {}), source: source(values), n: points.length,
      oklab: median.map(tidy), method: `OKLab median of ${points.length} px, ${inset} px inset`,
      uncertainty: { p50DeltaE: tidy(quantile(distances, 0.5)), p90DeltaE: tidy(p90) } });
    rectangles.push({ name, values });
  }
  for (const { name, values } of boxes) {
    addMeasurement(env, { kind: "box", name, value: { image: values, ...(scale == null ? {} : { css: values.map((v) => tidy(v * scale)) }) }, unit: "px", class: "MEASURED", source: source(values), method: "User-declared image rectangle; CSS coordinates derived from explicit scale" });
    rectangles.push({ name, values });
  }
  for (const { name, values } of areas) {
    const [x, y, w, h] = values;
    let count = 0;
    for (let row = y; row < y + h; row++) for (let col = x; col < x + w; col++) if (!masked[row * width + col]) count++;
    addMeasurement(env, { kind: "area", name, value: tidy(100 * count / denominator), unit: "%", class: "MEASURED", count, denominator,
      denominatorDefinition: "all unmasked image pixels", approximate: false, source: source(values), method: "Exact pixel count inside the user-declared rectangle, excluding mask union" });
    rectangles.push({ name, values });
  }
  for (const { name, values } of repeats) {
    const spread = (axis) => Math.max(...values.map((v) => v[axis])) - Math.min(...values.map((v) => v[axis]));
    const axis = spread(0) >= spread(1) ? 0 : 1;
    const sorted = [...values].sort((a, b) => a[axis] - b[axis] || a[1 - axis] - b[1 - axis]);
    const gaps = sorted.slice(1).map((v, i) => v[axis] - sorted[i][axis] - sorted[i][axis + 2]);
    const stats = (list) => ({ gaps: list.map(tidy), median: tidy(quantile(list, 0.5)), min: tidy(Math.min(...list)), max: tidy(Math.max(...list)) });
    const sizes = (factor) => ({ widths: values.map((v) => tidy(v[2] * factor)), heights: values.map((v) => tidy(v[3] * factor)) });
    const value = { axis: axis ? "y" : "x", image: { ...stats(gaps), ...sizes(1) } };
    if (scale != null) {
      const css = gaps.map((v) => v * scale);
      value.css = { ...stats(css), ...sizes(scale), residuals: Object.fromEntries([4, 8].map((grid) => [String(grid), css.map((v) => tidy(v - Math.round(v / grid) * grid))])) };
    }
    addMeasurement(env, { kind: "rhythm", name, value, unit: "px", class: "MEASURED", source: { ...source(), boxes: values }, method: "Consecutive box gaps on dominant coordinate axis; signed residuals to nearest CSS grid multiple" });
    values.forEach((v, i) => rectangles.push({ name: `${name}-${i + 1}`, values: v }));
  }
  if (flags.palette) {
    const stride = Math.max(1, Math.ceil(denominator / 200000)), points = [];
    let eligible = 0;
    for (let p = 0; p < masked.length; p++) if (!masked[p]) {
      // Check alpha on every eligible pixel, including unsampled ones.
      if (data[p * 4 + 3] !== 255) throw new UsageError("backdrop required for translucent image pixels; flatten the image or mask those pixels");
      if (eligible++ % stride === 0) points.push(pixel(p));
    }
    const clusters = kmeans(points, { k }), families = [], other = { color: "other", count: 0 };
    for (const cluster of clusters) {
      if (cluster.count / points.length < 0.005) other.count += cluster.count;
      else families.push({ color: toHex(oklabToSrgb(cluster.center)), oklab: cluster.center.map(tidy), count: cluster.count });
    }
    if (other.count) families.push(other);
    // Largest-remainder rounding makes displayed shares total exactly 100.00.
    const basis = families.map((f) => f.count * 10000 / points.length), units = basis.map(Math.floor);
    const priority = basis.map((v, i) => ({ i, remainder: v - units[i] })).sort((a, b) => b.remainder - a.remainder || a.i - b.i);
    const remaining = 10000 - units.reduce((a, b) => a + b, 0);
    for (let i = 0; i < remaining; i++) units[priority[i].i]++;
    const value = families.map((f, i) => ({ ...f, sampledCount: f.count, share: units[i] / 100, denominator, approximate: true }));
    for (const f of value) delete f.count;
    addMeasurement(env, { kind: "palette", value, unit: "%", class: "INFERRED", denominator, denominatorDefinition: "all unmasked image pixels", approximate: true,
      sampled: points.length, stride, source: source(), method: "OKLab k-means++, mulberry32 seed 1, at most 50 iterations; merge Delta E < 5; families < 0.5% in other" });
    const total = units.reduce((a, b) => a + b, 0) / 100;
    addCheck(env, { id: "palette-share-total", status: Math.abs(total - 100) <= 0.01 ? "PASS" : "FAIL", blocking: true, evidence: { total, denominator } });
  }
  addCheck(env, { id: "image-decode", status: "PASS", evidence: { width, height, format: "PNG", bitDepth: 8 } });
  const output = emit(env, flags, "measure-image.json");
  if (flags.annotate) {
    const shapes = rectangles.map(({ name, values: [x, y, w, h] }) => `<g><rect x="${x}" y="${y}" width="${w}" height="${h}" fill="none" stroke="#FFAA00" stroke-width="1"/><text x="${x + 2}" y="${y + 12}" fill="#000000" stroke="#FFFFFF" stroke-width="0.5" paint-order="stroke" font-size="12">${xml(name)}</text></g>`).join("\n");
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"><image width="${width}" height="${height}" href="data:image/png;base64,${bytes.toString("base64")}"/>${shapes}</svg>\n`;
    writeFileSync(join(dirname(output), "annotations.svg"), svg);
  }
  return EXIT.OK;
}
