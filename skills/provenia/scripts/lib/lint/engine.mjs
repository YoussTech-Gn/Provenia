// Lint runner: tokenize, apply every catalog rule, resolve certainty, drift, baseline, SARIF.
import { readFileSync, existsSync, statSync, mkdirSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { basename, dirname, extname, join, relative, resolve } from "node:path";
import { createEnvelope, addCheck, exitCodeFor, writeEnvelope, SKILL_DIR } from "../envelope.mjs";
import { UsageError } from "../args.mjs";
import { sha256, stableStringify } from "../hash.mjs";
import { loadSchema, validate } from "../schema.mjs";
import { factApplies } from "./facts.mjs";
import { detectStack, walkFiles } from "./stack.mjs";
import { tokenize } from "./tokenize.mjs";
import { DEFAULT_ALLOW } from "./values.mjs";
import { nearestFindings } from "./rules/tokens.mjs";
import * as tokens from "./rules/tokens.mjs";
import * as rtl from "./rules/rtl.mjs";
import * as slop from "./rules/slop.mjs";
import * as a11y from "./rules/a11y.mjs";
import * as motion from "./rules/motion.mjs";
import * as rnRtl from "./rules/rn-rtl.mjs";
import * as nativewind from "./rules/nativewind.mjs";
import * as mobile from "./rules/mobile.mjs";
import * as optical from "./rules/optical.mjs";

const RUNNERS = [tokens, rtl, slop, a11y, motion, rnRtl, nativewind, mobile, optical];
const LINT_EXT = new Set([".css", ".scss", ".less", ".html", ".htm", ".jsx", ".tsx", ".js", ".ts", ".vue", ".svelte", ".astro", ".json"]);
const SKIP_DIR = new Set(["node_modules", ".git", "dist", "build", ".next", ".expo", "coverage", ".provenia", "Pods"]);
const DRIFT_EXT = new Set([".tsx", ".ts", ".css"]);
const AXES = ["colour", "type", "spacing", "radius", "shadow"];

const SWAP_RULES = new Set(["rtl-rn-physical", "nw-physical-class"]);
const SWAP_FACTS = { "rtl-rn-physical": ["RN-01"], "nw-physical-class": ["NW-01", "RN-01"] };

let ruleCache = null;
export function loadRules() {
  if (ruleCache) return ruleCache;
  ruleCache = JSON.parse(readFileSync(join(SKILL_DIR, "assets/rules/rules.json"), "utf8")).rules;
  return ruleCache;
}

export function loadFamilyMap() {
  const data = JSON.parse(readFileSync(join(SKILL_DIR, "assets/rules/family-map.json"), "utf8"));
  return Array.isArray(data.entries) ? data.entries : [];
}

// null means every catalog rule. visual-only keeps unmapped token, slop and nativewind rules,
// every opt-* rule, and mobile-continuous-corners.
export function ruleIdsForProfile(profile, rules = loadRules()) {
  if (!profile || profile === "full") return null;
  if (profile !== "visual-only") throw new UsageError("--profile must be full or visual-only");
  const mapped = new Set(loadFamilyMap().map((entry) => entry.provenia));
  return rules.filter((rule) => {
    if (rule.id.startsWith("opt-") || rule.id === "mobile-continuous-corners") return true;
    if (!["tokens", "slop", "nativewind"].includes(rule.category)) return false;
    return !mapped.has(rule.id);
  }).map((rule) => rule.id);
}

export function verifiedStack(over = {}) {
  const nw = over.nativewind ?? "4.2.7";
  const rn = over.rn ?? "0.89.0";
  const major = over.major ?? Number(nw.split(".")[0]);
  return {
    kind: over.kind ?? "expo",
    packages: [
      { name: "nativewind", installed: nw, declared: nw, source: "declared" },
      { name: "react-native", installed: rn, declared: rn, source: "declared" },
      { name: "react-native-css-interop", installed: "0.2.7", declared: "0.2.7", source: "declared" },
      { name: "react-native-css", installed: major >= 5 ? "4.0.0-rc.1" : null, declared: major >= 5 ? "4.0.0-rc.1" : null, source: "declared" },
      { name: "expo-localization", installed: "58.0.5", declared: "58.0.5", source: "declared" },
      { name: "expo", installed: "54.0.0", declared: "54.0.0", source: "declared" },
    ].filter((p) => p.installed),
    styling: {
      system: over.system ?? "nativewind",
      major,
      engine: major >= 5 ? "react-native-css" : "react-native-css-interop",
      secondSystems: [],
      configMismatch: over.configMismatch ?? null,
    },
    rn: { version: rn, swapInRtl: over.swap ?? "on", swapEvidence: "fixture" },
    expo: { newArchEnabled: over.newArch === undefined ? null : over.newArch, userInterfaceStyle: over.ui ?? "automatic" },
  };
}

export function lintSources(files, opts = {}) {
  const rules = loadRules();
  const byId = new Map(rules.map((r) => [r.id, r]));
  const stack = opts.stack ?? verifiedStack();
  const rtlOn = opts.rtl ?? false;
  const tier = opts.tier ?? "lite";
  const allow = new Set(opts.allow ?? DEFAULT_ALLOW);
  const profileIds = opts.profile ? ruleIdsForProfile(opts.profile) : null;
  const selected = opts.rules ? new Set(opts.rules) : null;
  const allowed = profileIds ? new Set(profileIds) : null;
  const only = allowed ? (selected ? new Set([...selected].filter((id) => allowed.has(id))) : allowed) : selected;
  const platforms = opts.platforms ?? ["web", "rn"];
  const defined = collectTokens(files.map((f) => ({ ...f, tokenSource: isTokenSource(f.path, opts.tokenGlobs) })), opts.tokens ?? []);
  const tokenNames = new Set(defined.flatMap((t) => [t.name, t.name.replace(/^--/, "")]));
  const darkTokens = opts.darkTokens ?? (defined.some((t) => /dark/i.test(t.name)) || files.some((f) => /prefers-color-scheme\s*:\s*dark/.test(f.source)));
  const ctxBase = { rtl: rtlOn, stack, tier, allow, tokenNames, tokens: defined, darkTokens };
  const models = files.map((file) => {
    const model = tokenize(file.path, file.source);
    model.filename = file.path;
    model.platform = file.platform ?? (platforms.length === 1 ? platforms[0] : guessPlatform(file.path, file.source, stack));
    model.tokenSource = isTokenSource(file.path, opts.tokenGlobs);
    return model;
  });
  let raw = [];
  for (const model of models) {
    const ctx = { ...ctxBase, platform: model.platform };
    for (const runner of RUNNERS) raw.push(...tag(runner.run(model, ctx), model));
  }
  raw.push(...tag(tokens.runProject(models, ctxBase), { platform: platforms[0], filename: files[0]?.path }));
  raw.push(...tag(motion.runProject(models), { platform: platforms[0] }));
  if (platforms.includes("rn")) {
    raw.push(...nativewind.runProject(models, ctxBase));
    raw.push(...mobile.secondSystems(models, ctxBase));
    raw.push(...mobile.uiStyle(ctxBase, models.find((m) => m.platform === "rn")?.filename ?? files[0]?.path));
  }
  raw.push(...nearestFindings(raw));
  raw = raw.filter((f) => {
    const rule = byId.get(f.ruleId);
    if (!rule) return false;
    const platform = f.platform ?? platforms[0];
    if (!rule.platforms.includes(platform)) return false;
    if (!platforms.includes(platform)) return false;
    if (only && !only.has(f.ruleId)) return false;
    return true;
  });
  const findings = assignOccurrence(raw.map((f) => applyPolicy(f, byId.get(f.ruleId), { ...ctxBase, tier })));
  const dynamic = models.reduce((n, m) => n + m.dynamicClassNames, 0);
  const limits = [];
  if (dynamic) limits.push(`${dynamic} dynamic className expressions not analysed`);
  const lines = driftLines(files);
  const drift = driftScore(findings, lines, opts.drift);
  const inventory = buildInventory(defined, models);
  return { findings, limits, drift, inventory, stack, models, dynamic, tokenCount: defined.length };
}

function tag(findings, model) {
  return findings.map((f) => ({ ...f, file: f.file ?? model.filename, platform: f.platform ?? model.platform }));
}

export function applyPolicy(finding, rule, ctx) {
  const facts = SWAP_RULES.has(rule.id) ? SWAP_FACTS[rule.id] : [rule.needsFact].filter(Boolean);
  let severity = finding.explicit ? finding.severity : rule.severity;
  let certainty = finding.explicit ? finding.certainty : rule.certainty;
  let downgraded = false;
  const applies = facts.every((id) => factApplies(id, ctx.stack));
  if (facts.length && !applies) {
    if (certainty === "certain") downgraded = true;
    certainty = "lead";
  }
  let swap = ctx.stack?.rn?.swapInRtl ?? "unknown";
  if (SWAP_RULES.has(rule.id)) {
    if (swap === "off") {
      severity = "error";
      certainty = applies ? "certain" : "lead";
      if (!applies) downgraded = true;
    } else {
      severity = "warn";
      certainty = "lead";
      swap = swap === "on" ? "on" : "unknown";
    }
  }
  if (rule.rtlOnly && !ctx.rtl) {
    if (certainty === "certain") downgraded = true;
    certainty = "lead";
  }
  if (severity === "info") certainty = "lead";
  const blocking = severity === "error" && certainty === "certain" && (rule.blockingInTiers ?? []).includes(ctx.tier);
  let message = finding.message;
  if (SWAP_RULES.has(rule.id)) {
    message = swap === "off"
      ? `${message}; left/right do not swap here, so use the start/end name`
      : `${message}; mirrors today through I18nManager's swap and breaks if that swap goes away`;
  }
  if (facts.length) message = `${message} (${facts.join(", ")})`;
  if (downgraded) message = `${message}; certainty lead: installed version is outside ${facts.join(", ")}`;
  return {
    ...finding,
    severity,
    certainty,
    blocking: blocking && certainty !== "lead",
    factId: rule.needsFact ?? facts[0] ?? null,
    factIds: facts,
    downgraded,
    swap: SWAP_RULES.has(rule.id) ? swap : finding.swap,
    message,
  };
}

function assignOccurrence(findings) {
  const seen = new Map();
  return findings.map((f) => {
    const snippet = String(f.snippet ?? "").replace(/\s+/g, " ").trim();
    const hash = sha256(snippet);
    const key = `${f.ruleId}\0${f.file}\0${hash}`;
    const occurrence = seen.get(key) ?? 0;
    seen.set(key, occurrence + 1);
    const fingerprint = `${f.ruleId}\n${f.file}\n${hash}\n${occurrence}`;
    return { ...f, snippet, occurrence, fingerprint };
  });
}

export function driftScore(findings, lines, bands = {}) {
  const healthy = bands.healthy ?? 0.5;
  const systemic = bands.systemic ?? 2;
  const counts = { colour: 0, type: 0, spacing: 0, radius: 0, shadow: 0 };
  for (const f of findings) {
    if (f.ruleId === "token-hardcoded-color") counts.colour++;
    else if (f.ruleId === "token-hardcoded-length" || (f.ruleId === "token-tailwind-arbitrary" && f.axis)) {
      const axis = f.axis === "color" ? "colour" : f.axis === "type" ? "type" : f.axis === "radius" ? "radius" : f.axis === "shadow" ? "shadow" : "spacing";
      if (counts[axis] != null) counts[axis]++;
    }
  }
  const drift = {};
  for (const axis of AXES) {
    const per100 = lines === 0 ? 0 : (counts[axis] / lines) * 100;
    const band = per100 < healthy ? "healthy" : per100 <= systemic ? "drifting" : "systemic";
    drift[axis] = { escapes: counts[axis], per100: Math.round(per100 * 100) / 100, band };
  }
  return drift;
}

function driftLines(files) {
  return files.filter((f) => DRIFT_EXT.has(extname(f.path))).reduce((n, f) => n + f.source.split("\n").length, 0);
}

// Proof-ledger id for a token name (proof.schema.json entries[].id: ^[a-z0-9][a-z0-9.-]*$).
export function ledgerId(name) {
  return String(name).toLowerCase().replace(/^--/, "").replace(/[^a-z0-9.-]+/g, "-").replace(/^[-.]+|-+$/g, "");
}

function buildInventory(tokens, models) {
  return {
    tokens: tokens.map((t) => ({ name: t.name, value: t.value, file: t.file, kind: t.kind, ledgerId: ledgerId(t.name) })),
    classes: models.flatMap((m) => m.classes.map((c) => ({
      name: c.raw, base: c.base, variants: c.variants, physical: c.physical, logical: c.logical,
      arbitrary: c.arbitrary, palette: c.palette, file: m.filename, line: c.line,
    }))),
    references: models.flatMap((m) => {
      const refs = [];
      for (const decl of m.declarations) {
        for (const hit of String(decl.value).matchAll(/var\(\s*--([\w-]+)/g)) refs.push({ name: hit[1], file: m.filename, line: decl.line });
      }
      return refs;
    }),
  };
}

function guessPlatform(path, source, stack) {
  const ext = extname(path);
  if ([".html", ".htm", ".css", ".scss", ".less", ".vue", ".svelte", ".astro"].includes(ext)) return "web";
  if (/from\s+["']react-native["']|StyleSheet\.create/.test(source) || stack.kind === "expo" || stack.kind === "react-native") return "rn";
  return "web";
}

export function lintAdapterFile(file, source, ctx = {}) {
  const stack = ctx.stack ?? ctx.facts ?? verifiedStack();
  const result = lintSources([{ path: file, source }], {
    stack,
    rtl: ctx.config?.rtl ?? ctx.rtl ?? false,
    tier: ctx.config?.tier ?? "lite",
    platforms: ctx.platform ? [ctx.platform] : undefined,
    rules: ctx.rule ? null : null,
  });
  return result.findings;
}

export function collectInputs(root, positionals, opts) {
  const skip = (name, path) => SKIP_DIR.has(name) || path.includes(`${join("ios", "Pods")}`) || path.includes(`${join("android", "build")}`);
  let files = [];
  const roots = positionals.length ? positionals.map((p) => resolve(root, p)) : [root];
  for (const start of roots) {
    if (!existsSync(start)) throw new UsageError(`path not found: ${start}`);
    const st = statSync(start);
    const list = st.isDirectory() ? walkFiles(start, skip) : [start];
    for (const file of list) {
      if (!lintable(file)) continue;
      if (skip(basename(file), file)) continue;
      files.push(file);
    }
  }
  if (opts.changed || opts.since) {
    const changed = gitChanged(root, opts.since || "HEAD");
    const set = new Set(changed);
    files = files.filter((f) => set.has(relative(root, f).split("\\").join("/")) || set.has(relative(root, f)));
  }
  return files;
}

function lintable(file) {
  const ext = extname(file);
  const base = basename(file);
  if (base === "app.json" || base.startsWith("app.config.")) return true;
  if (ext === ".json") return /tokens/i.test(base);
  return LINT_EXT.has(ext);
}

function gitChanged(root, since) {
  const diff = spawnSync("git", ["diff", "--name-only", since, "--relative"], { cwd: root, encoding: "utf8" });
  const untracked = spawnSync("git", ["ls-files", "--others", "--exclude-standard"], { cwd: root, encoding: "utf8" });
  if (diff.error || diff.status !== 0) throw new UsageError(diff.stderr?.trim() || "git diff failed");
  return [...(diff.stdout || "").split("\n"), ...(untracked.stdout || "").split("\n")].map((l) => l.trim()).filter(Boolean);
}

export function loadProjectConfig(root, configPath) {
  const path = configPath ? resolve(root, configPath) : join(root, ".provenia", "config.json");
  if (!existsSync(path)) {
    return {
      schema_version: "1.0", tier: "lite", locales: ["en"], rtl: false, surfaces: ["web"],
      tokens: { files: ["**/*tokens*.{css,json,ts,js}"] },
      lint: { allowLiterals: DEFAULT_ALLOW, drift: { healthy: 0.5, systemic: 2 } },
    };
  }
  const config = JSON.parse(readFileSync(path, "utf8"));
  const errors = validate(config, loadSchema("config"));
  if (errors.length) throw new UsageError(`config ${path}: ${errors[0]}`);
  return config;
}

export function isTokenSource(path, globs = ["**/*tokens*.{css,json,ts,js}"]) {
  const rel = path.split("\\").join("/");
  return globs.some((g) => globMatch(rel, g));
}

function globMatch(path, glob) {
  let re = "";
  for (let i = 0; i < glob.length; i++) {
    if (glob.startsWith("**/", i)) { re += "(?:.*/)?"; i += 2; continue; }
    if (glob.startsWith("**", i)) { re += ".*"; i += 1; continue; }
    if (glob[i] === "*") { re += "[^/]*"; continue; }
    if (glob[i] === "{") {
      const end = glob.indexOf("}", i);
      const alts = glob.slice(i + 1, end).split(",").map(escapeReg);
      re += `(?:${alts.join("|")})`;
      i = end;
      continue;
    }
    re += escapeReg(glob[i]);
  }
  return new RegExp(`^${re}$`).test(path);
}

function escapeReg(text) {
  return text.replace(/[.+?^${}()|[\]\\]/g, "\\$&");
}

export function loadTokenFiles(root, globs) {
  const files = walkFiles(root, (name) => SKIP_DIR.has(name))
    .filter((f) => isTokenSource(relative(root, f).split("\\").join("/"), globs) || isTokenSource(basename(f), globs));
  return files.map((f) => ({ path: relative(root, f).split("\\").join("/"), source: readFileSync(f, "utf8") }));
}

function collectTokens(files, extra) {
  const tokens = [...extra];
  for (const file of files) {
    if (!file.tokenSource && !/tokens/i.test(basename(file.path))) continue;
    tokens.push(...tokensIn(file.path, file.source));
  }
  return tokens;
}

export function tokensIn(path, source) {
  const ext = extname(path);
  const out = [];
  if (ext === ".json") {
    try { walkJson(JSON.parse(source), "", path, out); } catch { /* ignore */ }
    return out;
  }
  if ([".css", ".scss", ".less"].includes(ext)) {
    for (const m of source.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) out.push({ name: m[1], value: m[2].trim(), file: path, kind: kindOf(m[1], m[2]) });
    return out;
  }
  for (const m of source.matchAll(/(?:export\s+)?(?:const|let)\s+\w+\s*=\s*\{([\s\S]*?)\n\}/g)) {
    for (const prop of m[1].matchAll(/(?:["']?)([\w-]+)(?:["']?)\s*:\s*([^,\n]+)/g)) {
      const value = prop[2].trim().replace(/["',]/g, "");
      out.push({ name: prop[1], value, file: path, kind: kindOf(prop[1], value) });
    }
  }
  return out;
}

function walkJson(value, prefix, file, out) {
  if (value && typeof value === "object" && !Array.isArray(value)) {
    for (const [k, v] of Object.entries(value)) walkJson(v, prefix ? `${prefix}.${k}` : k, file, out);
    return;
  }
  if (prefix && (typeof value === "string" || typeof value === "number")) {
    const name = prefix.split(".").pop();
    out.push({ name, value: String(value), file, kind: kindOf(name, value) });
  }
}

function kindOf(name, value) {
  const text = String(value);
  if (/color|colour|ink|bg/i.test(name) || /^#([0-9a-f]{3}|[0-9a-f]{6})/i.test(text)) return "color";
  if (/radius/i.test(name)) return "radius";
  if (/shadow/i.test(name)) return "shadow";
  if (/font|type|line/i.test(name)) return "type";
  return "spacing";
}

export function formatText(findings) {
  return findings.map((f) => `${f.file}:${f.line}:${f.column} ${f.ruleId} ${f.message}`).join("\n") + (findings.length ? "\n" : "");
}

export function toSarif(findings, rules) {
  const used = new Set(findings.map((f) => f.ruleId));
  return {
    $schema: "https://raw.githubusercontent.com/oasis-tcs/sarif-spec/master/Schemata/sarif-schema-2.1.0.json",
    version: "2.1.0",
    runs: [{
      tool: {
        driver: {
          name: "provenia",
          rules: rules.filter((r) => used.has(r.id)).map((r) => ({ id: r.id, shortDescription: { text: r.summary } })),
        },
      },
      results: findings.map((f) => ({
        ruleId: f.ruleId,
        level: f.blocking ? "error" : f.severity === "info" ? "note" : "warning",
        message: { text: f.message },
        locations: [{ physicalLocation: { artifactLocation: { uri: f.file }, region: { startLine: f.line, startColumn: f.column } } }],
      })),
    }],
  };
}

export function readBaseline(path) {
  const data = JSON.parse(readFileSync(path, "utf8"));
  const list = Array.isArray(data) ? data : data.fingerprints;
  return new Set(list);
}

export function baselineDocument(findings) {
  return { schema_version: "1.0", fingerprints: findings.map((f) => f.fingerprint) };
}

export async function execute(argv, flags, positionals) {
  if (flags.format && !["text", "json", "sarif"].includes(flags.format)) throw new UsageError("--format must be text, json or sarif");
  if (flags.rtl && !["auto", "on", "off"].includes(flags.rtl)) throw new UsageError("--rtl must be auto, on or off");
  if (flags.platform && !["auto", "web", "rn"].includes(flags.platform)) throw new UsageError("--platform must be auto, web or rn");
  if (flags.profile && !["full", "visual-only"].includes(flags.profile)) throw new UsageError("--profile must be full or visual-only");
  const cwd = process.cwd();
  const absTargets = positionals.length ? positionals.map((p) => resolve(cwd, p)) : [cwd];
  const soleDir = absTargets.length === 1 && existsSync(absTargets[0]) && statSync(absTargets[0]).isDirectory();
  const projectRoot = flags.root ? resolve(cwd, flags.root) : soleDir ? absTargets[0] : cwd;
  const config = loadProjectConfig(projectRoot, flags.config);
  const rtlOn = flags.rtl === "on" ? true : flags.rtl === "off" ? false : Boolean(config.rtl);
  const stack = detectStack(projectRoot);
  let platforms;
  if (flags.platform === "web") platforms = ["web"];
  else if (flags.platform === "rn") platforms = ["rn"];
  else if (stack.kind === "mixed") platforms = ["web", "rn"];
  else if (stack.kind === "expo" || stack.kind === "react-native") platforms = ["rn"];
  else platforms = ["web"];
  const scanTargets = flags.root ? (positionals.length ? positionals.map((p) => resolve(projectRoot, p)) : [projectRoot]) : absTargets;
  const files = collectInputs(projectRoot, scanTargets, { changed: flags.changed, since: flags.since })
    .map((abs) => ({ path: relative(projectRoot, abs).split("\\").join("/") || basename(abs), abs, source: readFileSync(abs, "utf8") }));
  const tokenGlobs = config.tokens?.files ?? ["**/*tokens*.{css,json,ts,js}"];
  const tokenFiles = loadTokenFiles(projectRoot, tokenGlobs).filter((t) => !files.some((f) => f.path === t.path));
  const result = lintSources([...files, ...tokenFiles.map((t) => ({ ...t, tokenSource: true }))], {
    stack,
    rtl: rtlOn,
    tier: config.tier ?? "lite",
    allow: config.lint?.allowLiterals ?? DEFAULT_ALLOW,
    platforms,
    rules: flags.rules ? flags.rules.split(",").map((s) => s.trim()).filter(Boolean) : null,
    profile: flags.profile ?? "full",
    tokenGlobs,
    drift: config.lint?.drift,
  });
  let findings = result.findings;
  if (flags.baseline) {
    const baselinePath = resolve(cwd, flags.baseline);
    if (!existsSync(baselinePath)) {
      if (!flags["write-baseline"]) throw new UsageError(`baseline not found: ${flags.baseline}`);
    } else {
      const known = readBaseline(baselinePath);
      findings = findings.filter((f) => !known.has(f.fingerprint));
    }
  }
  if (flags["write-baseline"]) {
    const dest = resolve(cwd, flags.baseline ?? join(projectRoot, ".provenia", "lint-baseline.json"));
    mkdirSync(dirname(dest), { recursive: true });
    writeFileSync(dest, stableStringify(baselineDocument(result.findings)) + "\n");
  }
  const blocking = findings.some((f) => f.blocking);
  const env = createEnvelope({
    tool: "lint",
    target: positionals[0] ?? projectRoot,
    surface: "none",
    argv,
    inputs: files.map((f) => ({ path: f.path, sha256: sha256(f.source) })),
    limits: result.limits,
  });
  env.run.stack = {
    kind: stack.kind,
    styling: stack.styling,
    rn: stack.rn,
    expo: stack.expo,
  };
  env.summary = {
    drift: result.drift,
    files: files.length,
    findings: findings.length,
    blocking: findings.filter((f) => f.blocking).length,
  };
  env.inventory = result.inventory;
  // Lite-tier G6 covers only tokens defined in the changed files; emitted only with --changed/--since.
  if (flags.changed || flags.since) {
    const changedFiles = new Set(files.map((f) => f.path));
    env.inventory = { ...env.inventory, changed: [...new Set(result.inventory.tokens.filter((t) => changedFiles.has(t.file)).map((t) => t.ledgerId))] };
  }
  env.findings = findings;
  addCheck(env, {
    id: "lint",
    status: files.length === 0 ? "NOT_APPLICABLE" : blocking ? "FAIL" : "PASS",
    blocking,
    certainty: "certain",
    evidence: { files: files.length, findings: findings.length, blocking: findings.filter((f) => f.blocking).length },
    reason: files.length === 0 ? "no-files" : undefined,
  });
  const errors = validate(env, loadSchema("envelope"));
  if (errors.length) {
    process.stderr.write(`${errors.join("\n")}\n`);
    return 4;
  }
  const written = writeEnvelope(env, { out: flags.out, root: cwd, file: "lint.json" });
  const format = flags.json ? "json" : (flags.format ?? "text");
  if (format === "json") process.stdout.write(stableStringify(env) + "\n");
  else if (format === "sarif") process.stdout.write(stableStringify(toSarif(findings, loadRules())) + "\n");
  else if (!flags.quiet) process.stdout.write(formatText(findings));
  void written;
  return exitCodeFor(env);
}
