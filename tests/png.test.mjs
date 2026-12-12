import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { deflateSync } from "node:zlib";
import { decodePng, encodePng, pngChunk, crc32 } from "../skills/provenia/scripts/lib/png.mjs";
import { png, expected } from "./measurement-helpers.mjs";

// Test encoder independently constructs every supported PNG color type/filter.
function custom({ type = 6, filter = 0, bitDepth = 8, interlace = 0, transparency, palette, invalidFilter = false } = {}) {
  const width = 7, height = 5, channels = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 }[type];
  const pixels = Buffer.from(Array.from({ length: width * height * channels }, (_, i) => type === 3 ? i % 3 : (i * 47 + 13) % 256));
  const raw = Buffer.alloc((width * channels + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (width * channels + 1)] = invalidFilter ? 5 : filter;
    for (let x = 0; x < width * channels; x++) {
      const i = y * width * channels + x;
      const a = x < channels ? 0 : pixels[i - channels], b = y ? pixels[i - width * channels] : 0, c = y && x >= channels ? pixels[i - width * channels - channels] : 0;
      let prediction = 0;
      if (filter === 1) prediction = a;
      if (filter === 2) prediction = b;
      if (filter === 3) prediction = Math.floor((a + b) / 2);
      if (filter === 4) {
        const choices = [a, b, c], p = a + b - c;
        prediction = choices.reduce((best, v) => Math.abs(p - v) < Math.abs(p - best) ? v : best, a);
      }
      raw[y * (width * channels + 1) + x + 1] = (pixels[i] - prediction + 256) % 256;
    }
  }
  const h = Buffer.alloc(13); h.writeUInt32BE(width); h.writeUInt32BE(height, 4); h[8] = bitDepth; h[9] = type; h[12] = interlace;
  const pal = palette ?? Buffer.from([255, 0, 0, 0, 255, 0, 0, 0, 255]);
  const chunks = [pngChunk("IHDR", h)];
  if (type === 3) chunks.push(pngChunk("PLTE", pal));
  if (transparency) chunks.push(pngChunk("tRNS", transparency));
  const z = deflateSync(raw), split = Math.floor(z.length / 2);
  chunks.push(pngChunk("IDAT", z.subarray(0, split)), pngChunk("IDAT", z.subarray(split)), pngChunk("IEND"));
  const rgba = Buffer.alloc(width * height * 4);
  for (let p = 0; p < width * height; p++) {
    const v = pixels.subarray(p * channels, (p + 1) * channels);
    let result = type === 0 ? [v[0], v[0], v[0], 255] : type === 4 ? [v[0], v[0], v[0], v[1]] : type === 3 ? [...pal.subarray(v[0] * 3, v[0] * 3 + 3), transparency?.[v[0]] ?? 255] : [...v.subarray(0, 3), type === 6 ? v[3] : 255];
    if (transparency && type === 0 && v[0] === transparency.readUInt16BE(0)) result[3] = 0;
    if (transparency && type === 2 && v.every((n, i) => n === transparency.readUInt16BE(i * 2))) result[3] = 0;
    rgba.set(result, p * 4);
  }
  return { bytes: Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), ...chunks]), image: { width, height, data: rgba } };
}
test("decoder handles all 25 color-type/filter combinations and split IDAT", () => {
  for (const type of [0, 2, 3, 4, 6]) for (let filter = 0; filter <= 4; filter++) {
    const { bytes, image } = custom({ type, filter });
    assert.deepEqual(decodePng(bytes), image, `type=${type} filter=${filter}`);
  }
});
test("palette alpha and transparent sample keys retain exact RGBA", () => {
  for (const [type, transparency] of [[3, Buffer.from([0, 127])], [0, Buffer.from([0, 13])], [2, Buffer.from([0, 13, 0, 60, 0, 107])]]) {
    const { bytes, image } = custom({ type, transparency }); assert.deepEqual(decodePng(bytes), image);
  }
});
test("encoder round-trips arbitrary RGBA bytes and committed flat fixture", () => {
  const { image } = custom(); assert.deepEqual(decodePng(encodePng(image)), image);
  const flat = decodePng(readFileSync(png("flat.png")));
  assert.equal(flat.width, expected.flat.width); assert.equal(flat.height, expected.flat.height);
  assert.equal(encodePng(flat).equals(readFileSync(png("flat.png"))), true);
});
test("decoder rejects corruption, truncation, unsupported depth/interlace and filters", () => {
  assert.throws(() => decodePng(Buffer.from("not PNG")), /signature/);
  const bytes = custom().bytes;
  for (const n of [8, 15, 30, bytes.length - 1]) assert.throws(() => decodePng(bytes.subarray(0, n)));
  const corrupt = Buffer.from(bytes); corrupt[29] ^= 1; assert.throws(() => decodePng(corrupt), /CRC/);
  assert.throws(() => decodePng(custom({ interlace: 1 }).bytes), /interlaced/);
  assert.throws(() => decodePng(custom({ bitDepth: 16 }).bytes), /8-bit/);
  assert.throws(() => decodePng(custom({ invalidFilter: true }).bytes), /filter/);
  assert.throws(() => decodePng(Buffer.concat([bytes, Buffer.from([0])])), /trailing/);
  const huge = Buffer.from(bytes); huge.writeUInt32BE(0x7fffffff, 16); huge.writeUInt32BE(crc32(huge.subarray(12, 29)), 29);
  assert.throws(() => decodePng(huge), /dimensions/);
  assert.throws(() => encodePng({ width: 1, height: 1, data: Buffer.alloc(0) }), /RGBA/);
});
