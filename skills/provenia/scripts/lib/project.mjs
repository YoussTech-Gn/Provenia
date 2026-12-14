// Loads a project's .provenia/ folder for the gate and report: config, refs, proof ledger, every run
// envelope with its freshness, and the mobile source hash (G18).
import { readFileSync, existsSync } from "node:fs";
import { join, resolve } from "node:path";
import { sha256, sha256File } from "./hash.mjs";
import { loadSchema, validate } from "./schema.mjs";
import { listFiles, matchFiles } from "./glob.mjs";

export const DEFAULT_SOURCE_GLOBS = ["app/**", "src/**", "components/**", "*.config.*", "app.json", "global.css", "tailwind.config.*", "package.json"];

function readJson(path, errors, label) {
  if (!existsSync(path)) { errors.push(`${label} missing`); return null; }
  try { return JSON.parse(readFileSync(path, "utf8")); } catch (e) { errors.push(`${label} is not valid JSON: ${e.message}`); return null; }
}

export function sourceHash(root, globs = DEFAULT_SOURCE_GLOBS) {
  const files = matchFiles(root, globs);
  return "sha256:" + sha256(files.map((f) => `${f} ${sha256File(join(root, f))}`).join("\n"));
}

// Among fresh envelopes, only the newest run per producer key counts. Key: tool, surface, target,
// run.scope and device fingerprint. Older runs get superseded/supersededBy and stay listed in the
// gate result and report, so nothing is hidden. Stale runs are excluded by freshness first.
export function supersedeKey(env) {
  return [env.tool, env.surface, env.target ?? "", env.run?.scope ?? "", env.device?.fingerprint ?? ""].join("|");
}
export function markSuperseded(envelopes) {
  const newest = new Map();
  const newer = (a, b) => (a.env.generatedAt !== b.env.generatedAt ? a.env.generatedAt > b.env.generatedAt : String(a.env.run?.id ?? "") > String(b.env.run?.id ?? ""));
  for (const e of envelopes.filter((x) => x.fresh)) {
    const k = supersedeKey(e.env);
    const cur = newest.get(k);
    if (!cur || newer(e, cur)) newest.set(k, e);
  }
  for (const e of envelopes.filter((x) => x.fresh)) {
    const top = newest.get(supersedeKey(e.env));
    if (top !== e) { e.superseded = true; e.supersededBy = top.rel; }
  }
  return envelopes;
}
// Envelopes the gate counts: fresh and not superseded by a newer run of the same producer.
export const counted = (e) => e.fresh && !e.superseded;

export function loadProject(root) {
  root = resolve(root);
  const dir = join(root, ".provenia");
  const schemaErrors = [];
  const config = readJson(join(dir, "config.json"), schemaErrors, "config.json");
  const proof = readJson(join(dir, "proof.json"), schemaErrors, "proof.json");
  const refsRaw = readJson(join(dir, "refs.json"), schemaErrors, "refs.json");
  if (config) schemaErrors.push(...validate(config, loadSchema("config")).map((e) => `config.json ${e}`));
  if (proof) schemaErrors.push(...validate(proof, loadSchema("proof")).map((e) => `proof.json ${e}`));
  const refs = Array.isArray(refsRaw) ? refsRaw : refsRaw?.refs ?? [];
  if (refsRaw && !Array.isArray(refs)) schemaErrors.push("refs.json must be an array or { refs: [] }");
  for (const [i, r] of refs.entries()) if (!r?.id || !(r.path || r.url)) schemaErrors.push(`refs.json[${i}] needs id and path or url`);

  const envelopes = [];
  if (existsSync(dir)) {
    for (const rel of listFiles(dir, new Set(["node_modules"])).filter((f) => /^(runs|native)\/.+\.json$/.test(f))) {
      let env;
      try { env = JSON.parse(readFileSync(join(dir, rel), "utf8")); } catch { continue; }
      if (typeof env?.tool !== "string" || !env.tool.startsWith("provenia ") || !Array.isArray(env.checks)) continue;
      const staleInputs = [];
      for (const input of env.run?.inputs ?? []) {
        const p = resolve(root, input.path);
        if (!existsSync(p) || sha256File(p) !== input.sha256) staleInputs.push(input.path);
      }
      envelopes.push({ rel, env, fresh: staleInputs.length === 0, staleInputs });
    }
  }
  markSuperseded(envelopes);
  const mobile = config?.mobile;
  const hash = mobile ? sourceHash(root, mobile.sourceGlobs ?? DEFAULT_SOURCE_GLOBS) : null;
  return { root, dir, config, proof, refs, envelopes, schemaErrors, sourceHash: hash };
}
