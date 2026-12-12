import { existsSync, readFileSync, writeFileSync, renameSync, unlinkSync } from "node:fs";
import { join, resolve, relative } from "node:path";
import { randomUUID } from "node:crypto";
import { parseArgs, UsageError } from "../lib/args.mjs";
import { sha256, stableStringify } from "../lib/hash.mjs";
import { createEnvelope, addCheck, exitCodeFor, writeEnvelope } from "../lib/envelope.mjs";
import { decodePng } from "../lib/png.mjs";

const MAX_BYTES = 64 * 1024 * 1024;
export function imageSize(bytes) {
  if (bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) { const { width, height } = decodePng(bytes); return { width, height }; }
  if (bytes[0] !== 0xff || bytes[1] !== 0xd8) return null;
  let offset = 2;
  while (offset < bytes.length) {
    if (bytes[offset++] !== 0xff) throw new UsageError("invalid JPEG marker");
    while (bytes[offset] === 0xff) offset++;
    const marker = bytes[offset++];
    if (marker === 0xd9 || marker === 0xda) break;
    if (marker === 0x01 || marker >= 0xd0 && marker <= 0xd7) continue;
    if (offset + 2 > bytes.length) throw new UsageError("truncated JPEG length");
    const length = bytes.readUInt16BE(offset);
    if (length < 2 || offset + length > bytes.length) throw new UsageError("truncated JPEG segment");
    if ([0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf].includes(marker)) {
      if (length < 8) throw new UsageError("invalid JPEG SOF");
      const height = bytes.readUInt16BE(offset + 3), width = bytes.readUInt16BE(offset + 5);
      if (!width || !height) throw new UsageError("invalid JPEG dimensions");
      return { width, height };
    }
    offset += length;
  }
  throw new UsageError("JPEG has no supported SOF dimensions");
}
async function bytesFor(entry, root) {
  if (entry.url) {
    const url = new URL(entry.url);
    if (!["http:", "https:"].includes(url.protocol) || url.username || url.password) throw new UsageError("reference URLs must be HTTP(S) without credentials");
    const response = await fetch(url, { signal: AbortSignal.timeout(15000) });
    if (!response.ok) throw new UsageError(`reference HTTP ${response.status}`);
    const reader = response.body.getReader(), chunks = []; let size = 0;
    try {
      for (;;) { const { value, done } = await reader.read(); if (done) break; size += value.length; if (size > MAX_BYTES) throw new UsageError("reference exceeds 64 MiB"); chunks.push(Buffer.from(value)); }
    } finally { await reader.cancel(); }
    return Buffer.concat(chunks);
  }
  try { const bytes = readFileSync(resolve(root, entry.path)); if (bytes.length > MAX_BYTES) throw new UsageError("reference exceeds 64 MiB"); return bytes; }
  catch (error) { if (error.usage) throw error; throw new UsageError(`cannot read reference ${entry.path}: ${error.code}`); }
}
function saveManifest(path, manifest) {
  const temp = `${path}.${randomUUID()}.tmp`;
  try { writeFileSync(temp, stableStringify(manifest) + "\n", { flag: "wx" }); renameSync(temp, path); }
  finally { if (existsSync(temp)) unlinkSync(temp); }
}
export async function main(argv) {
  const { flags, positionals } = parseArgs(argv, { root: { type: "string" }, id: { type: "string" }, rights: { type: "string" }, "css-width": { type: "string" } });
  const [action, input] = positionals;
  if (!["add", "list", "check"].includes(action) || positionals.length !== (action === "add" ? 2 : 1)) throw new UsageError("ref add <path|url> --id R1 | ref list | ref check");
  if (action !== "add" && [flags.id, flags.rights, flags["css-width"]].some((value) => value !== undefined)) throw new UsageError("--id, --rights and --css-width are only valid for ref add");
  const root = resolve(flags.root ?? process.cwd()), path = join(root, ".provenia/refs.json");
  if (!existsSync(path)) throw new UsageError("run init before ref");
  let manifest;
  try { manifest = JSON.parse(readFileSync(path, "utf8")); } catch { throw new UsageError("invalid refs.json"); }
  if (!manifest || !Array.isArray(manifest.refs)) throw new UsageError("refs.json must contain a refs array");
  const env = createEnvelope({ tool: "ref", argv, target: root });
  if (action === "add") {
    if (!/^[A-Za-z0-9_.-]+$/.test(flags.id ?? "")) throw new UsageError("ref add needs a valid --id");
    if (manifest.refs.some((entry) => entry.id === flags.id)) throw new UsageError(`duplicate reference id: ${flags.id}`);
    const cssWidth = flags["css-width"] === undefined ? undefined : Number(flags["css-width"]);
    if (cssWidth !== undefined && (!Number.isFinite(cssWidth) || cssWidth <= 0)) throw new UsageError("--css-width must be a positive number");
    const entry = { id: flags.id, ...(/^https?:/i.test(input) ? { url: input } : { path: relative(root, resolve(root, input)).replaceAll("\\", "/") }), rights: flags.rights ?? null, added: new Date().toISOString().slice(0, 10) };
    const bytes = await bytesFor(entry, root);
    entry.sha256 = sha256(bytes);
    try { entry.pixelSize = imageSize(bytes); } catch (error) { throw new UsageError(`cannot size reference: ${error.message}`); }
    if (cssWidth !== undefined) entry.cssWidth = cssWidth;
    manifest.refs.push(entry); saveManifest(path, manifest);
  }
  if (action === "check") for (const entry of manifest.refs) {
    try { const hash = sha256(await bytesFor(entry, root)); addCheck(env, { id: `ref-${entry.id}`, status: hash === entry.sha256 ? "PASS" : "FAIL", blocking: true, evidence: { expected: entry.sha256, actual: hash } }); }
    catch (error) { addCheck(env, { id: `ref-${entry.id}`, status: "FAIL", blocking: true, evidence: { reason: error.message } }); }
  }
  env.refs = manifest.refs;
  writeEnvelope(env, { out: flags.out, root, file: "ref.json" });
  if (flags.json) process.stdout.write(stableStringify(env) + "\n");
  else if (!flags.quiet) process.stdout.write(`${manifest.refs.map((entry) => `${entry.id}: ${entry.path ?? entry.url} sha256=${entry.sha256} pixels=${JSON.stringify(entry.pixelSize)}`).join("\n")}\n${action === "check" ? env.checks.map((check) => `${check.id}: ${check.status}`).join("\n") + "\n" : ""}`);
  return exitCodeFor(env);
}
