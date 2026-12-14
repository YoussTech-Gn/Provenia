// Adapter registry (see references/mobile-native.md "Adding an adapter later" and docs/DECISIONS.md X-4). Each platform is one adapter behind one contract; the gate imports
// only requiredChecks() and the surface vocabulary. Adapters never import each other.
//
// export default {
//   id: "rn",                                 // unique, lowercase
//   surfaces: ["rn-web", "android", "ios"],   // surface values it can produce
//   detect(root, fs)            -> { score: 0..1, facts: {} }      pure
//   lintGlobs(config)           -> string[]
//   lint(file, source, ctx)     -> Finding[]   ctx = { facts, config, rule(id) }   pure
//   render(opts, ctx)           -> Promise<Envelope>   optional; must restore any state it changes
//   requiredChecks(tier, config)-> { [surface]: string[] }
// };
import web from "./web.mjs";
import rn from "./rn.mjs";
import { SURFACES } from "../envelope.mjs";

const REQUIRED = ["id", "surfaces", "detect", "lintGlobs", "lint", "requiredChecks"];
export const ADAPTERS = Object.freeze([web, rn]);

export function validateAdapter(a) {
  const missing = REQUIRED.filter((k) => !(k in a));
  if (missing.length) throw new Error(`adapter ${a.id ?? "?"} lacks ${missing.join(", ")}`);
  if (!/^[a-z][a-z0-9-]*$/.test(a.id)) throw new Error(`bad adapter id ${a.id}`);
  for (const s of a.surfaces) if (!SURFACES.includes(s)) throw new Error(`adapter ${a.id}: unknown surface ${s}`);
  if ("render" in a && typeof a.render !== "function") throw new Error(`adapter ${a.id}: render must be a function`);
  return a;
}

for (const a of ADAPTERS) validateAdapter(a);
const ids = ADAPTERS.map((a) => a.id);
if (new Set(ids).size !== ids.length) throw new Error("duplicate adapter id");

export const getAdapter = (id) => ADAPTERS.find((a) => a.id === id) ?? null;

// Which adapters apply to a detected stack.kind.
export function adaptersForStack(kind) {
  switch (kind) {
    case "next": case "web-static": return [getAdapter("web")];
    case "expo": case "react-native": return [getAdapter("rn")];
    case "mixed": return [getAdapter("web"), getAdapter("rn")];
    default: return [];
  }
}

// Union of required checks per surface across adapters.
export function requiredChecks(adapters, tier, config) {
  const out = {};
  for (const a of adapters) for (const [surface, checks] of Object.entries(a.requiredChecks(tier, config))) {
    out[surface] = [...new Set([...(out[surface] ?? []), ...checks])];
  }
  return out;
}
