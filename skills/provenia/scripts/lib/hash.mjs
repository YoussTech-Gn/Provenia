// Hashing and run identifiers.
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";

export const sha256 = (data) => createHash("sha256").update(data).digest("hex");
export const sha256File = (path) => sha256(readFileSync(path));

// runId = YYYYMMDD-HHMMSS-<6 hex of sha256(argv)> in UTC.
export function runId(argv, date = new Date()) {
  const iso = date.toISOString();
  const stamp = `${iso.slice(0, 10).replace(/-/g, "")}-${iso.slice(11, 19).replace(/:/g, "")}`;
  return `${stamp}-${sha256(JSON.stringify(argv)).slice(0, 6)}`;
}

// Stable JSON: sorted keys, so byte-identical output for identical data.
export function stableStringify(value, indent = 2) {
  const sort = (v) => Array.isArray(v) ? v.map(sort)
    : v && typeof v === "object" ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, sort(v[k])])) : v;
  return JSON.stringify(sort(value), null, indent);
}
