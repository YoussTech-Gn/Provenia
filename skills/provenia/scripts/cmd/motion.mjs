// provenia motion --from <kinetia-report.json> [--surface web|rn-web|android|ios] [--source <file>…] [--scope <name>] [--root <dir>]
// Imports a Kinetia motion report (contract motion-evidence/1) as a Provenia envelope so the gate can
// use it (rule G21). Provenia did not run the probe, so every imported check is a non-blocking lead
// with reverifiable: false. Kinetia's VERIFIED/PARTIAL/NOT_TESTED words are never imported.
import { readFileSync, existsSync, mkdirSync, writeFileSync } from "node:fs";
import { resolve, relative, join, dirname } from "node:path";
import { parseArgs, UsageError } from "../lib/args.mjs";
import { createEnvelope, addCheck, addMeasurement, writeEnvelope, STATUS, SURFACES } from "../lib/envelope.mjs";
import { sha256 } from "../lib/hash.mjs";
import { stableStringify } from "../lib/hash.mjs";
import { loadSchema, validate } from "../lib/schema.mjs";

export const KINETIA_TOOLS = Object.freeze(["kinetia interrupt_probe", "kinetia analyze_recording", "kinetia slop_check"]);
const RENAME = { single_motion: "single", "slop-audit": "slop-audit" };

// Kinetia check id -> Provenia check id (^[a-z0-9-]+$).
export function motionCheckId(id) {
  const base = RENAME[id] ?? String(id).replace(/_/g, "-").toLowerCase();
  return `motion-${base}`.replace(/[^a-z0-9-]+/g, "-");
}

export function importReport(report, { bytes, surface, scope = null, inputs, argv, now = new Date() }) {
  if (!KINETIA_TOOLS.includes(report?.tool)) throw new UsageError(`--from must be a Kinetia report (${KINETIA_TOOLS.join(", ")}); got tool ${JSON.stringify(report?.tool)}`);
  if (report.schema_version !== "1.0") throw new UsageError(`unsupported Kinetia schema_version ${JSON.stringify(report.schema_version)} (expected "1.0")`);
  if (!Array.isArray(report.checks)) throw new UsageError("Kinetia report has no checks array");
  const chosen = surface ?? report.surface ?? (report.tool === "kinetia interrupt_probe" ? "web" : null);
  if (!chosen) throw new UsageError(`${report.tool} has no surface: pass --surface web|rn-web|android|ios`);
  if (!SURFACES.includes(chosen) || chosen === "none") throw new UsageError(`unknown surface ${chosen}`);
  const producer = { tool: report.tool, version: report.version ?? null, generatedAt: report.generatedAt ?? null, sha256: sha256(bytes) };
  const env = createEnvelope({
    tool: "motion", target: report.target ?? null, surface: chosen, argv, inputs, scope, now,
    limits: [`Imported from ${report.tool} ${report.version ?? ""}`.trim() + "; Provenia did not run the probe, so these checks are leads and are not re-verified.", ...(report.limits ?? [])],
    extra: { contract: report.contract ?? "motion-evidence/1", producer },
  });
  for (const c of report.checks) {
    if (!STATUS.includes(c.status)) throw new UsageError(`check ${c.id} has status ${c.status}; motion-evidence/1 allows ${STATUS.join(", ")}`);
    const reason = c.status === "SKIPPED" ? String(c.reason ?? c.evidence?.reason ?? "skipped by Kinetia") : undefined;
    addCheck(env, { id: motionCheckId(c.id), status: c.status, blocking: false, certainty: "lead", reason,
      evidence: { producer, reverifiable: false, kinetia: c.evidence ?? {} } });
  }
  const method = `${report.tool} ${report.version ?? "unknown"}, imported`;
  const settle = report.evidence?.window?.settleMs ?? report.checks.find((c) => c.id === "duration")?.evidence?.settleMs;
  if (Number.isFinite(settle)) addMeasurement(env, { kind: "motion-settle", value: Math.round(settle * 100) / 100, unit: "ms", class: "MEASURED", surface: chosen, method });
  const peak = report.evidence?.analysis?.peak;
  if (Number.isFinite(peak)) addMeasurement(env, { kind: "motion-peak", value: peak, unit: "changed-area-fraction", class: "MEASURED", surface: chosen, method });
  return env;
}

export async function main(argv) {
  const { flags, positionals } = parseArgs(argv, {
    from: { type: "string" }, surface: { type: "string" }, source: { type: "string", multiple: true }, scope: { type: "string" }, root: { type: "string", default: "." },
  }, { allowPositionals: false });
  void positionals;
  if (!flags.from) throw new UsageError("motion needs --from <kinetia-report.json>");
  if (flags.scope && !/^[a-z0-9][a-z0-9.-]*$/.test(flags.scope)) throw new UsageError("--scope must match ^[a-z0-9][a-z0-9.-]*$");
  const root = resolve(flags.root);
  const from = resolve(flags.from);
  if (!existsSync(from)) throw new UsageError(`cannot read ${flags.from}`);
  const bytes = readFileSync(from);
  let report;
  try { report = JSON.parse(bytes.toString("utf8")); } catch (e) { throw new UsageError(`--from is not JSON: ${e.message}`); }
  const rel = (p) => relative(root, p).split("\\").join("/");
  const inputs = [{ path: rel(from), sha256: sha256(bytes) }];
  for (const s of flags.source ?? []) {
    const p = resolve(root, s);
    if (!existsSync(p)) throw new UsageError(`--source not found: ${s}`);
    inputs.push({ path: rel(p), sha256: sha256(readFileSync(p)) });
  }
  const env = importReport(report, { bytes, surface: flags.surface, scope: flags.scope ?? null, inputs, argv });
  const errors = validate(env, loadSchema("envelope"));
  if (errors.length) throw new Error(`invalid motion envelope: ${errors.join("; ")}`);
  const path = writeEnvelope(env, { out: flags.out, root, file: "motion.json" });
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(join(dirname(path), "kinetia-source.json"), bytes);
  if (flags.json) process.stdout.write(stableStringify(env) + "\n");
  else if (!flags.quiet) {
    for (const c of env.checks) process.stdout.write(`${c.id.padEnd(28)} ${c.status}${c.reason ? ` (${c.reason})` : ""}\n`);
    process.stdout.write(`motion: imported ${env.checks.length} check(s) from ${report.tool} as leads (surface ${env.surface})  ${path}\n`);
  }
  return 0;
}
