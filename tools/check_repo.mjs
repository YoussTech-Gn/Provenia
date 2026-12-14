#!/usr/bin/env node
// Repository checks for Provenia: budgets, links, version sync, generated files, credits, Kinetia
// contract phrases, migration table, support data. No dependencies. Exit 0 = ok, 1 = violations.
// Usage: node tools/check_repo.mjs
import { readFileSync, readdirSync, statSync, existsSync } from "node:fs";
import { join, dirname, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { render as renderRules } from "./gen_rule_docs.mjs";
import { render as renderPortable, countWords } from "./build_portable.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const skill = join(root, "skills/provenia");
const refs = join(skill, "references");
const errors = [];
const fail = (n, msg) => errors.push(`[${n}] ${msg}`);
const read = (p) => readFileSync(p, "utf8");
const today = new Date().toISOString().slice(0, 10);

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    if ([".git", "node_modules"].includes(name)) continue;
    const p = join(dir, name);
    statSync(p).isDirectory() ? walk(p, out) : out.push(p);
  }
  return out;
}
const files = walk(root);
const md = files.filter((f) => f.endsWith(".md"));

// Frontmatter (simple YAML subset: top-level keys and one nested map).
const skillText = read(join(skill, "SKILL.md"));
const fmMatch = skillText.match(/^---\n([\s\S]*?)\n---\n/);
const fm = fmMatch ? fmMatch[1] : "";
const body = fmMatch ? skillText.slice(fmMatch[0].length) : skillText;
const name = fm.match(/^name:\s*(.+)$/m)?.[1].trim();
const descBlock = fm.match(/^description:\s*>-\n((?:\s{2,}.*\n?)+)/m)?.[1] ?? fm.match(/^description:\s*(.+)$/m)?.[1] ?? "";
const description = descBlock.split("\n").map((l) => l.trim()).filter(Boolean).join(" ");
const version = fm.match(/^\s+version:\s*"([^"]+)"/m)?.[1];

// 1 name
if (name !== "provenia" || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(name ?? "")) fail(1, `frontmatter name must be "provenia" (got ${name})`);
// 2 description
if (!description) fail(2, "description missing");
else if (description.length > 700) fail(2, `description is ${description.length} chars (max 700)`);
// 3 body budget
const bodyWords = countWords(body);
const bodyLines = body.trim().split("\n").length;
if (bodyWords > 1500) fail(3, `SKILL.md body is ${bodyWords} words (max 1500)`);
if (bodyLines > 200) fail(3, `SKILL.md body is ${bodyLines} lines (max 200)`);
// 4 reference budgets
for (const f of readdirSync(refs).filter((f) => f.endsWith(".md"))) {
  if (f === "rule-catalog.md") continue;
  const w = countWords(read(join(refs, f)));
  if (w > 1800) fail(4, `references/${f} is ${w} words (max 1800)`);
}
// 5 relative links resolve; references do not link to other references
for (const f of md) {
  if (f.includes(`${join("portable", "")}`)) continue;
  const text = read(f).replace(/```[\s\S]*?```/g, "");
  for (const m of text.matchAll(/\]\(([^)\s]+)\)/g)) {
    const target = m[1];
    if (/^(https?:|mailto:|#)/.test(target)) continue;
    const path = resolve(dirname(f), target.split("#")[0]);
    if (!existsSync(path)) fail(5, `${relative(root, f)}: broken link ${target}`);
    if (f.startsWith(refs) && path.startsWith(refs)) fail(5, `${relative(root, f)}: references must not link to other references (${target})`);
  }
}
// 6 version sync
const changelog = read(join(root, "CHANGELOG.md"));
const clTop = changelog.match(/^## \[(\d[^\]]*)\]/m)?.[1];
const cff = read(join(root, "CITATION.cff")).match(/^version:\s*"?([^"\n]+)"?/m)?.[1]?.trim();
const titleVersion = body.match(/^# PROVENIA v(\S+):/m)?.[1];
const portablePath = join(root, "portable/PROVENIA.md");
const portableVersion = existsSync(portablePath) ? read(portablePath).match(/Provenia (\S+) -->/)?.[1] : null;
for (const [where, v] of [["CHANGELOG top release", clTop], ["CITATION.cff", cff], ["SKILL.md title", titleVersion], ["portable/PROVENIA.md header", portableVersion]]) {
  if (v !== version) fail(6, `${where} says ${v}, SKILL.md metadata.version says ${version}`);
}
// 7 rule catalog generated
if (read(join(refs, "rule-catalog.md")) !== renderRules()) fail(7, "references/rule-catalog.md differs from gen_rule_docs.mjs output");
// 8 portable build
if (!existsSync(portablePath) || read(portablePath) !== renderPortable()) fail(8, "portable/PROVENIA.md differs from build_portable.mjs output");
// 8b exactly one "## C2. Motion" heading in the portable build (Kinetia parses the first one it finds)
if (existsSync(portablePath)) { const n = (read(portablePath).match(/^## C2\. Motion\b/gm) ?? []).length; if (n !== 1) fail(8, `portable/PROVENIA.md has ${n} "## C2. Motion" headings; expected exactly 1`); }
// 9 credits = sources.json
const sources = JSON.parse(read(join(root, "docs/sources.json"))).sources;
const credits = read(join(root, "CREDITS.md"));
for (const s of sources) if (!credits.includes(s.name)) fail(9, `CREDITS.md does not name ${s.name} (docs/sources.json id ${s.id})`);
for (const line of credits.split("\n").filter((l) => l.startsWith("- "))) {
  const label = line.slice(2).split(/[,(:]/)[0].trim();
  if (!sources.some((s) => line.includes(s.name))) fail(9, `CREDITS.md line "${label}" has no docs/sources.json entry`);
}
// 10 Kinetia contract phrases under ## C2. Motion
const c2 = body.match(/^## C2\. Motion\b[\s\S]*?(?=^## |(?![\s\S]))/m)?.[0] ?? "";
for (const p of ["cubic-bezier(0.23, 1, 0.32, 1)", "cubic-bezier(0.77, 0, 0.175, 1)", "micro-feedback 80–150 ms", "small transitions 180–260 ms", "sheets/screens 300–450 ms", "rare nonblocking moments 600–1200 ms", "sibling offsets around 30–60 ms"]) {
  if (!c2.includes(p)) fail(10, `## C2. Motion lacks "${p}"`);
}
if (countWords(c2.replace(/^## C2\. Motion/, "")) > 110) fail(10, "## C2. Motion is over 110 words");
// 11 migration table covers every v3.3 heading
const migration = read(join(root, "docs/MIGRATION_3_TO_4.md"));
const v33 = ["A0", "A1", "A2", "A3", "A4", "B0", "Phase 0", "Phase 1", "Phase 2", "Phase 3", "Phase 4", "Phase 5", "C1", "C2", "C3", "C4", "D1", "D2", "D3", "D4", "D5", "E", "F", "Final checklist", "Standards references"];
for (const h of v33) if (!new RegExp(`^\\| ${h.replace(/ /g, " ")}( |\\|)`, "m").test(migration)) fail(11, `docs/MIGRATION_3_TO_4.md has no row for v3.3 heading ${h}`);
// 12 no placeholders
for (const f of files.filter((f) => /\.(md|mjs|js|json|txt|cff|py)$/.test(f))) {
  const rel = relative(root, f).split(sep).join("/");
  if (/^(tests|evals)\/fixtures\//.test(rel) || rel === "tools/check_repo.mjs") continue;
  if (/\b(TODO|TBD|FIXME)\b|lorem ipsum/i.test(read(f))) fail(12, `${rel} contains TODO, TBD, FIXME or lorem ipsum`);
}
// 13 LF line endings
for (const f of files.filter((f) => /\.(md|mjs|js|json|txt|cff|py|yml|yaml)$/.test(f))) {
  if (read(f).includes("\r\n")) fail(13, `${relative(root, f)} has CRLF line endings`);
}
// 14 support data
const support = JSON.parse(read(join(skill, "assets/data/nativewind-support.json"))).facts;
const factIds = new Set(support.map((f) => f.id));
for (const f of support) {
  if (!f.claim || !f.appliesTo?.length || !f.evidence || !/^\d{4}-\d{2}-\d{2}$/.test(f.readAt ?? "")) fail(14, `fact ${f.id} needs claim, appliesTo, evidence and readAt`);
  else if (f.readAt > today) fail(14, `fact ${f.id} readAt ${f.readAt} is in the future`);
}
const rules = JSON.parse(read(join(skill, "assets/rules/rules.json"))).rules;
for (const r of rules) if (r.needsFact && !factIds.has(r.needsFact)) fail(14, `rule ${r.id} needs unknown fact ${r.needsFact}`);
const familyPath = join(skill, "assets/rules/family-map.json");
if (!existsSync(familyPath)) fail(18, "assets/rules/family-map.json is missing");
else {
  const family = JSON.parse(read(familyPath));
  const ids = new Set(rules.map((r) => r.id));
  if (!Array.isArray(family.entries)) fail(18, "family-map.json needs an entries array");
  else for (const entry of family.entries) {
    if (!ids.has(entry.provenia)) fail(18, `family-map provenia id ${entry.provenia} is not in rules.json`);
    if (entry.relation !== "same" && entry.relation !== "overlap") fail(18, `family-map ${entry.provenia} relation must be same or overlap`);
  }
}
// 15 routed references exist; mobile-native has no lint or render command
for (const m of body.matchAll(/`references\/([a-z0-9-]+\.md)`/g)) if (!existsSync(join(refs, m[1]))) fail(15, `routing names missing references/${m[1]}`);
const native = read(join(refs, "mobile-native.md"));
if (/provenia\.mjs\s+(lint|render)|`(lint|render)\s+--/.test(native)) fail(15, "mobile-native.md must stay reference-only (no lint or render command)");
// 16 no framework version numbers inside rules under skills/provenia (except the support data file)
const versionPattern = /\b(?:nativewind|react-native|expo|tailwindcss|next)(?:@|\s+v?)\d+\.\d+(?:\.\d+)?/i;
for (const f of files.filter((f) => f.startsWith(skill) && /\.(md|json)$/.test(f))) {
  if (f.endsWith("nativewind-support.json")) continue;
  const m = read(f).match(versionPattern);
  if (m) fail(16, `${relative(root, f)} hard-codes a framework version ("${m[0]}"); keep versions in nativewind-support.json`);
}
// 17 attribution sentences
const needs = {
  "mobile-rn-expo.md": ["come from Expo's expo-design-system skill (MIT)", "follow Vercel's react-native-skills (MIT as declared by its authors)", "follows Google's Android CLI skill (Apache-2.0)", "follow Callstack's agent-device (MIT)"],
  "mobile-native.md": ["follow swiftui-hig-skill (MIT)"],
  "arabic-rtl.md": ["arabic-design skill (MIT)", "alMubarmij's arabic-rtl skills (MIT)"],
  "visual-craft.md": ["Impeccable by Paul Bakaus (Apache-2.0)", "Anthropic's frontend-design skill (Apache-2.0)"],
};
for (const [f, phrases] of Object.entries(needs)) for (const p of phrases) if (!read(join(refs, f)).includes(p)) fail(17, `references/${f} lacks attribution "${p}"`);

if (errors.length) { console.error(errors.join("\n")); console.error(`${errors.length} violation(s)`); process.exit(1); }
console.log(`ok: ${md.length} markdown files, version ${version}, SKILL.md body ${bodyWords} words, description ${description.length} chars`);
