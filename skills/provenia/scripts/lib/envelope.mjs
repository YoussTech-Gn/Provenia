// The JSON envelope every Provenia command writes. Keys are a superset of Lumeni's and Kinetia's
// ({schema_version, tool, generatedAt, target, limits, ...}). Schema: assets/schemas/envelope.schema.json.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { runId as makeRunId, sha256File, stableStringify } from "./hash.mjs";

const skillDir = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
export const VERSION = readFileSync(join(skillDir, "SKILL.md"), "utf8").match(/^\s+version:\s*"([^"]+)"/m)[1];
export const SKILL_DIR = skillDir;

// Exact vocabularies. Never add a value without updating SKILL.md §1 and the schemas.
export const EVIDENCE = Object.freeze(["MEASURED", "INFERRED", "DERIVED", "DESIGNED", "UNKNOWN"]);
export const STATUS = Object.freeze(["PASS", "FAIL", "SKIPPED", "NOT_APPLICABLE"]);
export const DELIVERY = Object.freeze(["VERIFIED_FOR_REVIEW", "UNVERIFIED_DRAFT", "BLOCKED"]);
export const RTL_STATUS = Object.freeze(["VERIFIED", "PARTIAL", "NOT_TESTED"]);
export const SURFACES = Object.freeze(["web", "rn-web", "android", "ios", "none"]);
export const NATIVE_SURFACES = Object.freeze(["android", "ios"]);
export const CERTAINTY = Object.freeze(["certain", "lead"]);
export const SCHEMA_VERSION = "1.0";

// Exit codes for every command except gate.
export const EXIT = Object.freeze({ OK: 0, BLOCKING_FAIL: 1, USAGE: 2, NO_CAPABILITY: 3, INTERNAL: 4 });
// gate only.
export const GATE_EXIT = Object.freeze({ VERIFIED_FOR_REVIEW: 0, UNVERIFIED_DRAFT: 10, BLOCKED: 11 });

// Drop credentials, query and hash from URLs; keep file paths as given.
export function sanitizeTarget(target) {
  if (target == null) return null;
  try {
    const u = new URL(target);
    if (!/^https?:$/.test(u.protocol)) return target;
    return `${u.protocol}//${u.host}${u.pathname}`;
  } catch { return target; }
}

export function createEnvelope({ tool, target = null, surface = "none", argv = [], backend = null, inputs = [], limits = [], now = new Date(), scope = null, extra = {} }) {
  if (!SURFACES.includes(surface)) throw new Error(`unknown surface ${surface}`);
  return {
    schema_version: SCHEMA_VERSION,
    tool: `provenia ${tool}`,
    version: VERSION,
    generatedAt: now.toISOString().replace(/\.\d{3}Z$/, "Z"),
    target: sanitizeTarget(target),
    surface,
    limits: [...limits],
    run: { id: makeRunId([tool, ...argv], now), argv: [tool, ...argv], backend, node: process.versions.node, inputs: inputs.map(hashInput), ...(scope ? { scope } : {}) },
    checks: [],
    measurements: [],
    ...extra,
  };
}

// inputs: path strings or { path, sha256 }.
export function hashInput(input) {
  if (typeof input === "object" && input.sha256) return { path: input.path, sha256: input.sha256 };
  const path = typeof input === "string" ? input : input.path;
  return { path, sha256: sha256File(path) };
}

export function addCheck(env, { id, status, blocking = false, certainty = "certain", evidence = {}, reason, message, surface }) {
  if (!STATUS.includes(status)) throw new Error(`bad check status ${status}`);
  if (!CERTAINTY.includes(certainty)) throw new Error(`bad certainty ${certainty}`);
  if (certainty === "lead" && blocking) throw new Error(`a lead is never blocking (${id})`);
  if (status === "SKIPPED" && !reason) throw new Error(`SKIPPED needs a reason (${id})`);
  const check = { id, status, blocking: status === "FAIL" && blocking, certainty, evidence };
  if (reason) check.reason = reason;
  if (message) check.message = message;
  if (surface && surface !== env.surface) check.surface = surface;
  env.checks.push(check);
  return check;
}

export function addMeasurement(env, m) {
  if (!EVIDENCE.includes(m.class)) throw new Error(`bad evidence class ${m.class}`);
  const id = m.id ?? `m-${String(env.measurements.length + 1).padStart(4, "0")}`;
  const entry = { id, ...m };
  env.measurements.push(entry);
  return entry;
}

export function skipAll(env, ids, reason) {
  for (const id of ids) addCheck(env, { id, status: "SKIPPED", reason });
}

export function exitCodeFor(env) {
  return env.checks.some((c) => c.status === "FAIL" && c.blocking) ? EXIT.BLOCKING_FAIL : EXIT.OK;
}

// Write to <out>/<file> (out defaults to <root>/.provenia/runs/<runId>/). Returns the path written.
export function writeEnvelope(env, { out, root = process.cwd(), file }) {
  const dir = out ? resolve(root, out) : join(root, ".provenia", "runs", env.run.id);
  const path = out && /\.json$/.test(out) ? resolve(root, out) : join(dir, file);
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, stableStringify(env) + "\n");
  return path;
}
