// Gate rules G1–G20. Rules and states are documented in references/verification.md ("D1. Proof table
// and status", "Honest limits of the gate", "Surfaces"). evaluate() is pure over a project loaded by
// lib/project.mjs loadProject(), so every rule is testable without the file system.
import { DELIVERY, NATIVE_SURFACES } from "./envelope.mjs";
import { requiredChecks, getAdapter } from "./adapters/index.mjs";
import { counted } from "./project.mjs";
import { ledgerId } from "./lint/engine.mjs";

export const ALLOWED_PRODUCERS = ["provenia measure-image", "provenia extract-url", "provenia render", "provenia contrast", "provenia motion"];
export const DETERMINISTIC = ["provenia measure-image", "provenia contrast", "provenia lint"];
const AGENT_UNWAIVABLE = new Set(["measured-unverifiable", "implemented-unresolved", "render-overflow-x", "render-target-wcag", "render-contrast-text", "schema"]);
const RANK = { VERIFIED_FOR_REVIEW: 2, UNVERIFIED_DRAFT: 1, BLOCKED: 0 };
const lower = (a, b) => (RANK[a] <= RANK[b] ? a : b);

// ---------- value comparison (G2) ----------
function hexToOklab(hex) {
  const m = /^#?([0-9a-f]{6})$/i.exec(String(hex).trim());
  if (!m) return null;
  const n = parseInt(m[1], 16);
  const lin = (c) => { c /= 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
  const [r, g, b] = [lin(n >> 16), lin((n >> 8) & 255), lin(n & 255)];
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const mm = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [0.2104542553 * l + 0.793617785 * mm - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * mm + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * mm - 0.808675766 * s];
}
// OKLab distance scaled ×100 so 1 ≈ one just-noticeable step.
export function colorDelta(a, b) {
  const x = hexToOklab(a), y = hexToOklab(b);
  if (!x || !y) return Infinity;
  return Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]) * 100;
}
export function valuesMatch(entry, measured) {
  if (typeof entry === "string" && /^#[0-9a-f]{6}$/i.test(entry)) return colorDelta(entry, measured) <= 1;
  if (typeof entry === "number" && typeof measured === "number") return Math.abs(entry - measured) <= 0.5;
  return JSON.stringify(entry) === JSON.stringify(measured);
}

// ---------- helpers ----------
export function splitRef(ref) {
  const [path, frag] = String(ref ?? "").split("#");
  return { path: path.replace(/^\.provenia\//, ""), frag: frag ?? null };
}
function findEnvelope(project, path) { return project.envelopes.find((e) => e.rel === path) ?? null; }

function requiredSurfaces(project, findings) {
  const { config, proof } = project;
  const surfaces = new Set((config.surfaces ?? []).filter((s) => s === "web"));
  const out = { web: surfaces.has("web") ? "required" : null };
  const declared = config.mobile?.platforms;
  const detected = new Set(config.mobile?.detectedPlatforms ?? (declared ? declared : []));
  const isMobile = (config.surfaces ?? []).some((s) => NATIVE_SURFACES.includes(s) || s === "rn-web") || config.mobile;
  if (isMobile && !declared && !config.mobile?.detectedPlatforms) { detected.add("android"); detected.add("ios"); }
  for (const s of config.surfaces ?? []) if (NATIVE_SURFACES.includes(s)) detected.add(s);
  for (const [s, v] of Object.entries(proof.surfaces ?? {})) if (NATIVE_SURFACES.includes(s) && v.required) detected.add(s);
  const kept = new Set(declared ?? [...detected]);
  for (const p of detected) {
    if (kept.has(p)) { out[p] = "required"; continue; }
    const decision = (config.mobile?.scopeDecisions ?? []).find((d) => d.platform === p);
    if (decision?.decidedBy === "user" && (decision.reason ?? "").length >= 20) out[p] = "out-of-scope";
    else {
      out[p] = "required";
      findings.push({ rule: "G15", id: "scope-narrowed-by-agent", surface: p, message: `${p} was removed from scope without a user decision` });
    }
  }
  for (const p of kept) if (!(p in out) && NATIVE_SURFACES.includes(p)) out[p] = "required";
  return out;
}

// ---------- evaluate ----------
export function evaluate(project, { strict = false, reverify = null } = {}) {
  const rules = [];
  const findings = [];
  const fixes = [];
  const warnings = [];
  const caps = {}; // surface -> state cap
  const cap = (surface, state, rule, reason) => {
    caps[surface] = lower(caps[surface] ?? "VERIFIED_FOR_REVIEW", state);
    rules.push({ id: rule, outcome: "fail", cap: state, surface, findings: [reason] });
  };
  const capAll = (state, rule, reason) => cap("*", state, rule, reason);

  const { config, proof } = project;
  const tier = proof?.tier ?? config?.tier;
  let surfaceReq = null;
  let motion = null; // G21 summary: PASS | FAIL | NOT_TESTED, or null when motion is not required

  // G1 schemas
  if (project.schemaErrors.length) {
    capAll("BLOCKED", "G1", `schema: ${project.schemaErrors.slice(0, 5).join("; ")}`);
    fixes.push(...project.schemaErrors.map((e) => `fix schema error: ${e}`));
    return finish();
  }
  rules.push({ id: "G1", outcome: "pass" });

  // Fresh envelopes only (stale = an input file changed since the run), newest run per producer key.
  const fresh = project.envelopes.filter(counted);
  const entries = proof.entries;
  const byId = new Map(entries.map((e) => [e.id, e]));
  const unverifiable = new Set();

  // G2 measured entries resolve to an allowed producer, same value, unchanged inputs
  const g2 = [];
  for (const e of entries.filter((x) => x.class === "MEASURED")) {
    const { path, frag } = splitRef(e.measurementRef);
    const env = findEnvelope(project, path);
    const problem = (msg) => { g2.push(`${e.id}: ${msg}`); unverifiable.add(e.id); };
    if (!e.source || !e.measurementRef) { problem("MEASURED needs source and measurementRef"); continue; }
    if (!env) { problem(`measurementRef ${e.measurementRef} not found`); continue; }
    const tool = env.env.tool;
    const nativeEntry = NATIVE_SURFACES.includes(e.surface);
    const external = (config.externalProducers ?? []).includes(tool);
    if (nativeEntry ? !(tool === "provenia render" && env.env.surface === e.surface) : !(ALLOWED_PRODUCERS.includes(tool) || external)) { problem(`producer ${tool} (surface ${env.env.surface}) not allowed`); continue; }
    if (!nativeEntry && e.surface && env.env.surface !== e.surface && env.env.surface !== "none") { problem(`surface ${env.env.surface} does not match ${e.surface}`); continue; }
    if (!env.fresh) { problem(`inputs changed since the run (${env.staleInputs.join(", ")})`); continue; }
    const m = env.env.measurements.find((x) => x.id === frag);
    if (!m) { problem(`measurement ${frag} not in ${path}`); continue; }
    if (!valuesMatch(e.value, m.value)) { problem(`value ${JSON.stringify(e.value)} differs from measured ${JSON.stringify(m.value)}`); continue; }
  }
  // G3 reverify
  if (reverify) {
    for (const env of fresh.filter(({ env }) => DETERMINISTIC.includes(env.tool) ||
      env.tool === "provenia render" && NATIVE_SURFACES.includes(env.surface))) {
      const r = reverify(env);
      if (r.status === "different") {
        for (const e of entries.filter((x) => x.class === "MEASURED" && splitRef(x.measurementRef).path === env.rel)) { unverifiable.add(e.id); g2.push(`${e.id}: re-run of ${env.rel} differs`); }
        g2.push(`${env.rel}: re-run differs from stored output`);
      } else if (r.status === "unavailable") {
        warnings.push(`${env.rel}: not re-verified (${r.reason})`);
      }
    }
    for (const env of fresh.filter((x) => (config.externalProducers ?? []).includes(x.env.tool))) warnings.push(`${env.rel}: external producer, reverifiable: false`);
    for (const env of fresh.filter((x) => x.env.tool === "provenia motion")) warnings.push(`${env.rel}: imported from Kinetia, not re-verified`);
    rules.push({ id: "G3", outcome: "pass" });
  } else rules.push({ id: "G3", outcome: "not-applicable" });
  if (g2.length) {
    for (const s of g2) findings.push({ rule: "G2", id: "measured-unverifiable", message: s });
    capAll("UNVERIFIED_DRAFT", "G2", `measured-unverifiable: ${g2.length}`);
    fixes.push(...g2.map((s) => `measured-unverifiable ${s}: re-run the producer or reclassify the entry honestly`));
  } else rules.push({ id: "G2", outcome: "pass" });

  // G4 unresolved values in use
  const effective = (e) => (unverifiable.has(e.id) ? "UNKNOWN" : e.class);
  const g4 = entries.filter((e) => ["INFERRED", "UNKNOWN"].includes(effective(e)) && (e.usedBy ?? []).length);
  if (g4.length) {
    for (const e of g4) findings.push({ rule: "G4", id: "implemented-unresolved", message: `${e.id} (${effective(e)}) is used by ${e.usedBy.join(", ")}` });
    capAll("UNVERIFIED_DRAFT", "G4", `implemented-unresolved: ${g4.map((e) => e.id).join(", ")}`);
    fixes.push(...g4.map((e) => `implemented-unresolved ${e.id}: measure it, derive it, or record a DESIGNED decision before using it`));
  } else rules.push({ id: "G4", outcome: "pass" });

  // G5 per-class records
  const g5 = [];
  for (const e of entries) {
    if (e.class === "DERIVED") {
      if (!(e.parents ?? []).length || !e.rule) g5.push(`${e.id}: DERIVED needs parents and rule`);
      for (const p of e.parents ?? []) {
        const parent = byId.get(p);
        if (!parent) g5.push(`${e.id}: parent ${p} does not exist`);
        else if (effective(parent) === "UNKNOWN") g5.push(`${e.id}: parent ${p} is UNKNOWN`);
      }
    }
    if (e.class === "DESIGNED" && (!e.source || (e.rationale ?? "").length < 15)) g5.push(`${e.id}: DESIGNED needs a source and a rationale of 15+ characters`);
    if (["INFERRED", "UNKNOWN"].includes(e.class) && !(e.rationale ?? "").trim()) g5.push(`${e.id}: ${e.class} needs a rationale`);
  }
  if (g5.length) { findings.push(...g5.map((m) => ({ rule: "G5", id: "ledger-record", message: m }))); capAll("UNVERIFIED_DRAFT", "G5", g5.join("; ")); fixes.push(...g5); }
  else rules.push({ id: "G5", outcome: "pass" });

  // Required surfaces (G15) and required checks per surface
  surfaceReq = requiredSurfaces(project, findings);
  for (const f of findings.filter((f) => f.rule === "G15")) { cap(f.surface, "UNVERIFIED_DRAFT", "G15", f.message); fixes.push(`scope-narrowed-by-agent ${f.surface}: only the user can remove a platform (config.mobile.scopeDecisions with decidedBy "user")`); }
  const required = {};
  const cfgForChecks = { ...config, mobile: { ...(config.mobile ?? {}), platforms: Object.keys(surfaceReq).filter((s) => NATIVE_SURFACES.includes(s) && surfaceReq[s] === "required") } };
  if (surfaceReq.web === "required") Object.assign(required, requiredChecks([getAdapter("web")], tier, config));
  if (cfgForChecks.mobile.platforms.length) Object.assign(required, requiredChecks([getAdapter("rn")], tier, cfgForChecks));

  // G6 ledger coverage (token inventory from the newest fresh lint envelope)
  const lint = fresh.filter((e) => e.env.tool === "provenia lint").sort((a, b) => a.env.generatedAt < b.env.generatedAt ? 1 : -1)[0];
  if (tier !== "spec-only") {
    const inv = lint?.env.inventory;
    if (!inv) rules.push({ id: "G6", outcome: "not-applicable", findings: ["no lint token inventory; covered by G7"] });
    else {
      // Tokens are strings (older/synthetic) or lint objects {name, file, ledgerId}.
      const asToken = (t) => typeof t === "string" ? { id: t, label: t } : { id: t.ledgerId ?? ledgerId(t.name), label: `${t.name}${t.file ? ` (${t.file})` : ""}` };
      const tokens = (tier === "full" ? inv.tokens ?? [] : inv.changed ?? inv.tokens ?? []).map(asToken);
      const missing = tokens.filter((t) => !byId.has(t.id));
      const describe = (t) => t.id === t.label ? `"${t.id}"` : `"${t.id}" for token ${t.label}`;
      if (missing.length) { findings.push({ rule: "G6", id: "ledger-coverage", message: `no ledger entry for ${missing.map((t) => t.id).join(", ")}` }); capAll("UNVERIFIED_DRAFT", "G6", `ledger-coverage: ${missing.length} token(s)`); fixes.push(...missing.map((t) => `ledger-coverage: add an entry with id ${describe(t)} to proof.json`)); }
      else rules.push({ id: "G6", outcome: "pass" });
    }
  } else rules.push({ id: "G6", outcome: "not-applicable" });

  // Collect results of every check from fresh envelopes, keyed by surface.
  const results = [];
  for (const env of fresh) for (const c of env.env.checks) results.push({ ...c, surface: c.surface ?? env.env.surface, tool: env.env.tool, rel: env.rel });
  const waivers = validWaivers(proof.waivers ?? [], findings, warnings);
  const waived = (c) => waivers.find((w) => w.check === c.id && (!w.target || w.target === c.surface || w.target === c.rel)) ?? null;
  const isNative = (s) => NATIVE_SURFACES.includes(s);

  // G7 / G8 / G9 / G17 per surface
  const counts = { pass: 0, fail: 0, skipped: 0, waived: 0 };
  for (const c of results) {
    if (c.status === "PASS" || c.status === "NOT_APPLICABLE") counts.pass++;
    else if (c.status === "SKIPPED") counts.skipped++;
    else if (c.status === "FAIL" && c.blocking && waived(c) && !(isNative(c.surface) && waived(c).approvedBy !== "user")) counts.waived++;
    else if (c.status === "FAIL") counts.fail++;
  }
  const missingEvidence = {};
  for (const [surface, ids] of Object.entries(required)) {
    missingEvidence[surface] = [];
    for (const id of ids) {
      if (id === "lint") { if (!lint) { missingEvidence[surface].push("lint"); } continue; }
      const matches = results.filter((c) => c.id === id && (c.surface === surface || (c.surface === "none" && !isNative(surface))));
      if (!matches.length) missingEvidence[surface].push(id);
      else if (matches.some((c) => c.status === "SKIPPED")) missingEvidence[surface].push(`${id} (SKIPPED: ${matches.find((c) => c.status === "SKIPPED").reason})`);
    }
    if (missingEvidence[surface].length) {
      cap(surface, "UNVERIFIED_DRAFT", isNative(surface) ? "G17" : "G8", `required checks missing or skipped: ${missingEvidence[surface].join(", ")}`);
      fixes.push(`${surface}: run or record ${missingEvidence[surface].join(", ")}`);
    }
  }
  const supersededCount = project.envelopes.filter((e) => e.superseded).length;
  rules.push({ id: "G7", outcome: "pass", findings: [`${fresh.length} counted, ${project.envelopes.filter((e) => !e.fresh).length} stale, ${supersededCount} superseded artifact(s)`] });
  const blocking = results.filter((c) => c.status === "FAIL" && c.blocking);
  for (const c of blocking) {
    const w = waived(c);
    const nativeNeedsUser = isNative(c.surface) && (!w || w.approvedBy !== "user");
    if (w && !nativeNeedsUser) continue;
    const surfaces = c.surface === "none" ? Object.keys(required) : [c.surface];
    for (const s of surfaces.length ? surfaces : ["*"]) cap(s, "UNVERIFIED_DRAFT", isNative(s) ? "G17" : "G9", `blocking FAIL ${c.id} in ${c.rel}`);
    fixes.push(`${c.id} (${c.rel}): ${c.message ?? "fix the failure, or ask the user for a waiver"}`);
  }
  if (!blocking.length) rules.push({ id: "G9", outcome: "pass" });

  // G11 RTL component claims
  if (config.rtl) {
    const downgraded = [];
    for (const r of proof.rtlComponents ?? []) {
      if (r.status === "NOT_TESTED") continue;
      const { path, frag } = splitRef(r.checkRef);
      const env = fresh.find((e) => e.rel === path);
      const c = env?.env.checks.find((x) => x.id === frag);
      const ok = r.status === "VERIFIED" ? c?.status === "PASS" : c && ["PASS", "FAIL"].includes(c.status);
      if (!ok) downgraded.push(`${r.component} ${r.status} → NOT_TESTED`);
    }
    rules.push({ id: "G11", outcome: downgraded.length ? "warn" : "pass", findings: downgraded });
    if (downgraded.length) warnings.push(...downgraded.map((d) => `RTL claim downgraded: ${d}`));
  } else rules.push({ id: "G11", outcome: "not-applicable" });

  // G12 spec-only
  if (tier === "spec-only") capAll("UNVERIFIED_DRAFT", "G12", "spec-only tier is at most UNVERIFIED_DRAFT");
  // G13 blockers / references
  const hasRefs = (project.refs?.refs ?? project.refs ?? []).length > 0 || proof.sources.some((s) => s.kind === "reference");
  if (proof.blockers.length) { capAll("BLOCKED", "G13", `blockers: ${proof.blockers.join("; ")}`); fixes.push(...proof.blockers.map((b) => `blocker: ${b}`)); }
  else if (!hasRefs && !config.independentDesign) { capAll("BLOCKED", "G13", "no references and no authorization for independent design"); fixes.push("add references with `ref add`, or record config.independentDesign: true after the user authorizes it"); }
  else rules.push({ id: "G13", outcome: "pass" });

  // G16 / G18 / G19 / G20 native evidence
  for (const p of Object.keys(surfaceReq).filter((s) => isNative(s) && surfaceReq[s] === "required")) {
    const natives = project.envelopes.filter((e) => e.env.tool === "provenia render" && e.env.surface === p);
    const valid = natives.filter((e) => e.env.device?.fingerprint && e.env.device?.kind && e.env.device?.capabilities && e.env.restore);
    const freshNative = valid.filter((e) => e.fresh && project.sourceHash && e.env.app?.sourceHash === project.sourceHash);
    const screens = (config.mobile?.screens ?? []).map((s) => s.name);
    const covered = new Set(freshNative.flatMap((e) => (e.env.configs ?? []).flatMap((c) => (c.screens ?? []).filter((s) => s.idle === true).map((s) => s.name))));
    const uncovered = screens.filter((s) => !covered.has(s));
    if (valid.length && !freshNative.length) {
      cap(p, "UNVERIFIED_DRAFT", "G18", `native evidence for ${p} is stale (source changed since the device run)`);
      fixes.push(`${p}: re-run render --target ${p} on a device; the source changed since the last run`);
    } else if (!freshNative.length || uncovered.length) {
      const rnweb = project.envelopes.some((e) => e.env.surface === "rn-web");
      const why = !freshNative.length ? (rnweb ? "only rn-web evidence (web rendering of the same code; native checks NOT_TESTED)" : "no device run") : `screens not covered: ${uncovered.join(", ")}`;
      findings.push({ rule: rnweb && !freshNative.length ? "G19" : "G16", id: "no-native-evidence", surface: p, message: why });
      cap(p, "UNVERIFIED_DRAFT", rnweb && !freshNative.length ? "G19" : "G16", `no-native-evidence (${p}): ${why}`);
      fixes.push(p === "android" ? "android: run render --target android with adb on a phone or emulator; its automated tests use synthetic adb responses"
        : "ios: native evidence needs macOS + simctl; the owner can record an iOS scope decision");
    } else {
      rules.push({ id: "G16", outcome: "pass", surface: p, findings: [`device kinds: ${[...new Set(freshNative.map((e) => e.env.device.kind))].join(", ")}`] });
    }
  }
  // G21 motion evidence imported from Kinetia (`provenia motion`). Only when config.motion.required.
  // A missing, SKIPPED or FAILed motion check caps the surface at UNVERIFIED_DRAFT, never BLOCKED.
  const motionCfg = config.motion ?? {};
  if (motionCfg.required) {
    const inScope = Object.keys(surfaceReq).filter((s) => surfaceReq[s] === "required");
    const targets = (motionCfg.surfaces ?? []).length ? motionCfg.surfaces.filter((s) => inScope.includes(s)) : inScope;
    const states = [];
    for (const s of targets) {
      const ids = isNative(s) ? ["motion-still-runs", "motion-capture-adequate"] : ["motion-reduced-motion", "motion-interruption", ...(config.rtl ? ["motion-direction"] : [])];
      const how = isNative(s) ? "`analyze_recording` on a screen recording" : "`interrupt_probe`";
      const missing = [], failed = [];
      for (const id of ids) {
        const found = results.filter((c) => c.tool === "provenia motion" && c.id === id && c.surface === s);
        const waivedFail = (c) => c.status === "FAIL" && waived(c) && !(isNative(s) && waived(c).approvedBy !== "user");
        if (!found.length || found.every((c) => c.status === "SKIPPED")) missing.push(id);
        else if (found.some((c) => c.status === "FAIL" && !waivedFail(c))) failed.push(id);
        else if (!found.some((c) => c.status === "PASS" || waivedFail(c))) missing.push(id);
      }
      if (missing.length || failed.length) {
        const parts = [...(missing.length ? [`missing or skipped: ${missing.join(", ")}`] : []), ...(failed.length ? [`FAIL: ${failed.join(", ")}`] : [])];
        cap(s, "UNVERIFIED_DRAFT", "G21", `motion (${s}): ${parts.join("; ")}`);
        findings.push({ rule: "G21", id: "motion-evidence", surface: s, message: parts.join("; ") });
        fixes.push(`motion (${s}): run Kinetia ${how} then \`provenia motion --from <report.json>\` (${parts.join("; ")})`);
      }
      states.push(failed.length ? "FAIL" : missing.length ? "NOT_TESTED" : "PASS");
    }
    motion = states.includes("FAIL") ? "FAIL" : states.includes("NOT_TESTED") || !states.length ? "NOT_TESTED" : "PASS";
    if (motion === "PASS") rules.push({ id: "G21", outcome: "pass" });
  } else rules.push({ id: "G21", outcome: "not-applicable" });

  for (const e of project.envelopes.filter((x) => x.env.restore && x.env.restore.ok === false)) {
    warnings.push(`G20 ${e.rel}: device settings were not restored; restore them with: ${(e.env.restore.commands ?? ["see the envelope restore object"]).join(" && ")}`);
  }

  return finish();

  function finish() {
    const surfaceStates = {};
    const fallback = Object.fromEntries((Array.isArray(config?.surfaces) && config.surfaces.length ? config.surfaces : ["web"]).map((x) => [x, "required"]));
    const inScope = Object.entries(surfaceReq ?? fallback);
    for (const [s, req] of inScope) {
      if (req === null) continue;
      if (req === "out-of-scope") { surfaceStates[s] = { state: "OUT_OF_SCOPE", rules: [], missingEvidence: [] }; continue; }
      const st = lower(caps[s] ?? "VERIFIED_FOR_REVIEW", caps["*"] ?? "VERIFIED_FOR_REVIEW");
      surfaceStates[s] = { state: st, rules: rules.filter((r) => r.outcome === "fail" && (r.surface === s || r.surface === "*")).map((r) => r.id), missingEvidence: [] };
    }
    const states = Object.values(surfaceStates).map((x) => x.state).filter((x) => DELIVERY.includes(x));
    const state = states.length ? states.reduce(lower) : (caps["*"] ?? "UNVERIFIED_DRAFT");
    return { state, rules, findings, fixes: [...new Set(fixes)], warnings, surfaces: surfaceStates, motion };
  }
}

function validWaivers(waivers, findings, warnings) {
  const valid = [];
  let agentCount = 0;
  for (const w of waivers) {
    const bad = (why) => { warnings.push(`waiver for ${w.check} ignored: ${why}`); findings.push({ rule: "G10", id: "waiver-invalid", message: `${w.check}: ${why}` }); };
    if ((w.reason ?? "").length < 20) { bad("reason shorter than 20 characters"); continue; }
    if (w.approvedBy === "agent") {
      if (AGENT_UNWAIVABLE.has(w.check) || w.check.startsWith("mobile-") || (w.check.startsWith("motion-") && (!w.target || NATIVE_SURFACES.includes(w.target)))) { bad("only the user can waive this check"); continue; }
      if (++agentCount > 3) { bad("more than 3 agent waivers"); continue; }
    }
    valid.push(w);
  }
  return valid;
}
