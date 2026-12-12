#!/usr/bin/env node
// Builds portable/PROVENIA.md: SKILL.md followed by every reference in a fixed order, for chat tools
// that accept one file. Usage: node tools/build_portable.mjs [--check]
import { readFileSync, writeFileSync, existsSync, mkdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const skill = join(root, "skills/provenia");
const out = join(root, "portable/PROVENIA.md");
export const ORDER = ["foundation", "pipeline", "visual-craft", "motion", "ux-production", "web", "mobile-rn-expo",
  "mobile-native", "arabic-rtl", "verification", "delivery", "scripts", "integrations", "rule-catalog", "sources"];
const MAX_WORDS = 26000;

export const countWords = (md) =>
  md.replace(/^---\n[\s\S]*?\n---\n/, "").replace(/```[\s\S]*?```/g, "").split(/\s+/).filter(Boolean).length;

export function version() {
  return readFileSync(join(skill, "SKILL.md"), "utf8").match(/^\s+version:\s*"([^"]+)"/m)[1];
}

export function render() {
  const anchor = (name) => `#file-references-${name}`;
  const fix = (md) => md
    .replace(/\]\((?:\.\.\/)?(?:references\/)?([a-z0-9-]+)\.md(#[^)]*)?\)/g, (_, n) => `](${anchor(n)})`);
  const parts = [`<!-- generated: do not edit; Provenia ${version()} -->`, "", fix(readFileSync(join(skill, "SKILL.md"), "utf8")).trimEnd()];
  for (const name of ORDER) {
    parts.push("", "---", "", `# File: references/${name}.md`, "", fix(readFileSync(join(skill, "references", `${name}.md`), "utf8")).trimEnd());
  }
  return parts.join("\n") + "\n";
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const text = render();
  const words = countWords(text);
  if (words > MAX_WORDS) { console.error(`portable build is ${words} words, above the ${MAX_WORDS} limit`); process.exit(1); }
  if (process.argv.includes("--check")) {
    const current = existsSync(out) ? readFileSync(out, "utf8") : "";
    if (current !== text) { console.error("portable/PROVENIA.md is out of date: run node tools/build_portable.mjs"); process.exit(1); }
    console.log(`ok: portable/PROVENIA.md up to date (${words} words)`);
  } else {
    mkdirSync(dirname(out), { recursive: true });
    writeFileSync(out, text);
    console.log(`wrote portable/PROVENIA.md (${words} words)`);
  }
}
