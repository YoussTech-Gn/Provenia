// Version gate for rules that carry needsFact. Certainty stays at the rule maximum only when an
// installed (or, failing that, declared) version is listed in the fact's appliesTo.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { SKILL_DIR } from "../envelope.mjs";

let cached = null;

export function loadFacts() {
  if (cached) return cached;
  const data = JSON.parse(readFileSync(join(SKILL_DIR, "assets/data/nativewind-support.json"), "utf8"));
  cached = new Map(data.facts.map((f) => [f.id, f]));
  return cached;
}

export function packageVersion(stack, name) {
  const found = (stack?.packages ?? []).find((p) => p.name === name);
  if (!found) return null;
  return found.installed || found.declared || null;
}

export function factApplies(id, stack) {
  if (!id) return true;
  const fact = loadFacts().get(id);
  if (!fact) return false;
  for (const entry of fact.appliesTo ?? []) {
    const version = packageVersion(stack, entry.package);
    if (version && version === entry.versions) return true;
  }
  return false;
}

export function factAppliesAll(ids, stack) {
  return ids.filter(Boolean).every((id) => factApplies(id, stack));
}
