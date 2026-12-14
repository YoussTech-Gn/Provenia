// provenia gate [--root <dir>] [--reverify] [--strict] [--json]
// Decides VERIFIED_FOR_REVIEW / UNVERIFIED_DRAFT / BLOCKED from .provenia/ and prints, as its last
// line, `PROVENIA GATE: <STATE> (pass n, fail n, skipped n, waived n)[ surfaces: ...]`.
// Exit 0 / 10 / 11 for the three states, 2 usage, 4 internal error.
import { writeFileSync, mkdtempSync, readFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { tmpdir } from "node:os";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { parseArgs, UsageError } from "../lib/args.mjs";
import { loadProject, counted } from "../lib/project.mjs";
import { evaluate } from "../lib/gate.mjs";
import { GATE_EXIT, VERSION, SCHEMA_VERSION } from "../lib/envelope.mjs";
import { sha256, stableStringify } from "../lib/hash.mjs";
import { addNativeChecks } from "../lib/render/native-evidence.mjs";

const router = fileURLToPath(new URL("../provenia.mjs", import.meta.url));

export function gateLine(result) {
  const c = result.counts;
  let line = `PROVENIA GATE: ${result.state} (pass ${c.pass}, fail ${c.fail}, skipped ${c.skipped}, waived ${c.waived})`;
  const names = Object.keys(result.surfaces);
  if (names.some((n) => n === "android" || n === "ios")) line += " surfaces: " + names.map((n) => `${n}=${result.surfaces[n].state}`).join(" ");
  if (result.motion) line += ` motion=${result.motion}`; // only when config.motion.required (G21)
  return line;
}

// Re-run a deterministic producer from its recorded argv and compare measurements and checks.
export function makeReverifier(project) {
  return (entry) => {
    if (entry.env.tool === "provenia render" && ["android", "ios"].includes(entry.env.surface)) {
      if (entry.env.surface !== "android" || entry.env.controller !== "adb" || !Array.isArray(entry.env.deviceCommands)) {
        return { status: "unavailable", reason: "no offline native artifacts in this envelope" };
      }
      const again = { ...entry.env, checks: [] };
      addNativeChecks(again, dirname(join(project.dir, entry.rel)), project.config);
      const same = stableStringify(again.checks) === stableStringify(entry.env.checks) && !entry.env.measurements.length;
      return { status: same ? "same" : "different" };
    }
    const [cmd, ...rest] = entry.env.run?.argv ?? [];
    if (!existsSync(join(fileURLToPath(new URL("..", import.meta.url)), "cmd", `${cmd}.mjs`))) return { status: "unavailable", reason: `${cmd} not in this build` };
    const out = join(mkdtempSync(join(tmpdir(), "provenia-reverify-")), "out.json");
    const args = [];
    for (let i = 0; i < rest.length; i++) { if (rest[i] === "--out") { i++; continue; } if (rest[i] === "--json") continue; args.push(rest[i]); }
    const r = spawnSync(process.execPath, [router, cmd, ...args, "--out", out], { cwd: project.root, encoding: "utf8" });
    if (!existsSync(out)) return { status: "unavailable", reason: `re-run produced no envelope (exit ${r.status})` };
    const again = JSON.parse(readFileSync(out, "utf8"));
    const same = stableStringify(again.measurements) === stableStringify(entry.env.measurements) && stableStringify(again.checks) === stableStringify(entry.env.checks);
    return { status: same ? "same" : "different" };
  };
}

export function runGate(root, { reverify = false, strict = false, now = new Date() } = {}) {
  const project = loadProject(root);
  const result = evaluate(project, { strict, reverify: reverify ? makeReverifier(project) : null });
  const counts = { pass: 0, fail: 0, skipped: 0, waived: 0 };
  // counts are recomputed here from fresh envelopes so they match what the gate used
  const results = project.envelopes.filter(counted).flatMap((e) => e.env.checks);
  for (const c of results) {
    if (c.status === "PASS" || c.status === "NOT_APPLICABLE") counts.pass++;
    else if (c.status === "SKIPPED") counts.skipped++;
    else if (c.status === "FAIL") counts.fail++;
  }
  const waivedIds = new Set((project.proof?.waivers ?? []).filter((w) => (w.reason ?? "").length >= 20).map((w) => w.check));
  counts.waived = results.filter((c) => c.status === "FAIL" && c.blocking && waivedIds.has(c.id)).length;
  counts.fail -= counts.waived;
  const out = {
    schema_version: SCHEMA_VERSION, tool: "provenia gate", version: VERSION,
    generatedAt: now.toISOString().replace(/\.\d{3}Z$/, "Z"),
    state: result.state, rules: result.rules, counts, fixes: result.fixes, surfaces: result.surfaces,
    ...(result.motion ? { motion: result.motion } : {}),
    warnings: result.warnings, findings: result.findings,
    superseded: project.envelopes.filter((e) => e.superseded).map((e) => ({ rel: e.rel, by: e.supersededBy })),
  };
  out.line = gateLine(out);
  out.stateHash = sha256(stableStringify({ rules: out.rules, inputs: project.envelopes.map((e) => [e.rel, e.fresh]) }));
  return { project, out };
}

export async function main(argv) {
  const { flags } = parseArgs(argv, { root: { type: "string", default: "." }, reverify: { type: "boolean", default: false }, strict: { type: "boolean", default: false }, hook: { type: "string" } }, { allowPositionals: false });
  if (flags.hook) throw new UsageError("--hook is not available yet (planned)");
  const { project, out } = runGate(flags.root, { reverify: flags.reverify, strict: flags.strict });
  if (existsSync(project.dir)) writeFileSync(join(project.dir, "gate.json"), stableStringify(out) + "\n");
  if (flags.json) process.stdout.write(stableStringify(out) + "\n");
  else if (!flags.quiet) {
    for (const f of out.fixes) process.stdout.write(`fix: ${f}\n`);
    for (const w of out.warnings) process.stdout.write(`warning: ${w}\n`);
  }
  process.stdout.write(out.line + "\n");
  return GATE_EXIT[out.state];
}
