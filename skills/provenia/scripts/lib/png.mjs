// Original, dependency-free PNG codec: 8-bit, non-interlaced, all five filters.
// decodePng(bytes) -> { width, height, data: Buffer (row-major RGBA8) }.
// encodePng({ width, height, data }) -> Buffer; encoder emits RGBA8, filter None.
import { deflateSync, inflateSync } from "node:zlib";

const SIGNATURE = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
const MAX_BYTES = 64 * 1024 * 1024;
export function crc32(bytes) {
  let crc = 0xffffffff;
  for (const byte of bytes) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ ((crc & 1) ? 0xedb88320 : 0);
  }
  return (crc ^ 0xffffffff) >>> 0;
}
export function pngChunk(type, data = Buffer.alloc(0)) {
  const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const out = Buffer.alloc(body.length + 8);
  out.writeUInt32BE(data.length); body.copy(out, 4); out.writeUInt32BE(crc32(body), out.length - 4);
  return out;
}
function dimensions(width, height) {
  if (!Number.isSafeInteger(width) || !Number.isSafeInteger(height) || width < 1 || height < 1 || width * height * 4 > MAX_BYTES) {
    throw new Error("PNG dimensions exceed the 64 MiB decoded RGBA limit or are invalid");
  }
}
function paeth(a, b, c) {
  const p = a + b - c, da = Math.abs(p - a), db = Math.abs(p - b), dc = Math.abs(p - c);
  return da <= db && da <= dc ? a : db <= dc ? b : c;
}
export function decodePng(input) {
  const bytes = Buffer.from(input);
  if (!bytes.subarray(0, 8).equals(SIGNATURE)) throw new Error("invalid PNG signature");
  let width, height, type, channels, palette, transparency, ended = false, idatEnded = false;
  const compressed = [];
  let at = 8;
  while (at < bytes.length) {
    if (at + 12 > bytes.length) throw new Error("truncated PNG chunk");
    const size = bytes.readUInt32BE(at), end = at + 12 + size;
    if (end > bytes.length) throw new Error("truncated PNG chunk data");
    const name = bytes.toString("ascii", at + 4, at + 8), data = bytes.subarray(at + 8, end - 4);
    if (!/^[A-Za-z]{4}$/.test(name)) throw new Error("invalid PNG chunk type");
    if (crc32(bytes.subarray(at + 4, end - 4)) !== bytes.readUInt32BE(end - 4)) throw new Error(`PNG CRC mismatch in ${name}`);
    if (width == null && name !== "IHDR") throw new Error("PNG IHDR must be first");
    if (compressed.length && name !== "IDAT") idatEnded = true;
    if (name === "IHDR") {
      if (width != null || size !== 13) throw new Error("invalid or duplicate PNG IHDR");
      width = data.readUInt32BE(0); height = data.readUInt32BE(4); type = data[9];
      dimensions(width, height);
      if (data[12] !== 0) throw new Error("interlaced PNG is unsupported; use a non-interlaced PNG");
      if (data[8] !== 8) throw new Error("only 8-bit PNG is supported");
      channels = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 }[type];
      if (!channels || data[10] !== 0 || data[11] !== 0) throw new Error("unsupported PNG color, compression or filter method");
    } else if (name === "PLTE") {
      if (palette || compressed.length || !size || size % 3 || size > 768 || [0, 4].includes(type)) throw new Error("invalid PNG palette");
      palette = data;
    } else if (name === "tRNS") {
      if (transparency || compressed.length || (type === 3 && (!palette || !size || size > palette.length / 3)) || (type === 0 && size !== 2) || (type === 2 && size !== 6) || [4, 6].includes(type)) throw new Error("invalid PNG transparency");
      transparency = data;
    } else if (name === "IDAT") {
      if (idatEnded || (type === 3 && !palette)) throw new Error("invalid PNG IDAT order or missing palette");
      compressed.push(data);
    } else if (name === "IEND") {
      if (size || !compressed.length || end !== bytes.length) throw new Error("invalid PNG IEND or trailing data");
      ended = true; at = end; break;
    } else if (name[0] === name[0].toUpperCase()) throw new Error(`unsupported critical PNG chunk ${name}`);
    at = end;
  }
  if (!ended) throw new Error("PNG missing IEND");
  const stride = width * channels, expected = (stride + 1) * height;
  let raw;
  try { raw = inflateSync(Buffer.concat(compressed), { maxOutputLength: expected }); }
  catch (err) { throw new Error(`invalid PNG compressed data: ${err.message}`); }
  if (raw.length !== expected) throw new Error("PNG inflated size does not match IHDR");
  const scan = Buffer.alloc(stride * height), rgba = Buffer.alloc(width * height * 4);
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)];
    if (filter > 4) throw new Error(`invalid PNG filter ${filter}`);
    for (let x = 0; x < stride; x++) {
      const i = y * stride + x, left = x >= channels ? scan[i - channels] : 0;
      const up = y ? scan[i - stride] : 0, corner = y && x >= channels ? scan[i - stride - channels] : 0;
      const predictor = [0, left, up, Math.floor((left + up) / 2), paeth(left, up, corner)][filter];
      scan[i] = (raw[y * (stride + 1) + 1 + x] + predictor) & 255;
    }
  }
  for (let p = 0; p < width * height; p++) {
    const i = p * channels, out = p * 4;
    let r, g, b, a = 255;
    if (type === 3) {
      const index = scan[i];
      if (index * 3 + 2 >= palette.length) throw new Error("PNG palette index out of bounds");
      [r, g, b] = palette.subarray(index * 3, index * 3 + 3); a = transparency?.[index] ?? 255;
    } else if (type === 0 || type === 4) {
      r = g = b = scan[i];
      if (type === 4) a = scan[i + 1];
      else if (transparency && r === transparency.readUInt16BE(0)) a = 0;
    } else {
      [r, g, b] = scan.subarray(i, i + 3);
      if (type === 6) a = scan[i + 3];
      else if (transparency && r === transparency.readUInt16BE(0) && g === transparency.readUInt16BE(2) && b === transparency.readUInt16BE(4)) a = 0;
    }
    rgba.set([r, g, b, a], out);
  }
  return { width, height, data: rgba };
}
export function encodePng({ width, height, data }) {
  dimensions(width, height);
  if (!(data instanceof Uint8Array) || data.length !== width * height * 4) throw new Error("PNG encoder needs width*height*4 RGBA8 bytes");
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width); header.writeUInt32BE(height, 4); header[8] = 8; header[9] = 6;
  const raw = Buffer.alloc(height * (width * 4 + 1));
  for (let y = 0; y < height; y++) raw.set(data.subarray(y * width * 4, (y + 1) * width * 4), y * (width * 4 + 1) + 1);
  return Buffer.concat([SIGNATURE, pngChunk("IHDR", header), pngChunk("IDAT", deflateSync(raw)), pngChunk("IEND")]);
}
