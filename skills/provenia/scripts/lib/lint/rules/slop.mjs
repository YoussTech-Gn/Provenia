// Anti-slop and trilingual filler. Every hit is a lead except placeholder copy that is not marked as a sample.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { hue } from "../color.mjs";
import { SKILL_DIR } from "../../envelope.mjs";

let filler = null;
function lists() {
  if (!filler) filler = JSON.parse(readFileSync(join(SKILL_DIR, "assets/data/copy-filler.json"), "utf8"));
  return filler;
}

export function normalizeArabic(text) {
  return String(text)
    .replace(/[\u064B-\u065F\u0670]/g, "")
    .replace(/\u0640/g, "")
    .replace(/[\u0622\u0623\u0625\u0671]/g, "\u0627");
}

export function containsWord(text, word, arabic) {
  const hay = arabic ? normalizeArabic(text) : text;
  const needle = arabic ? normalizeArabic(word) : word;
  const escaped = needle.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const re = new RegExp(`(?<![\\p{L}\\p{N}])${escaped}(?![\\p{L}\\p{N}])`, arabic ? "u" : "iu");
  return re.test(hay);
}

export function run(model) {
  const findings = [];
  for (const decl of groupRules(model.declarations)) {
    const bg = decl.get("background-image") || decl.get("background") || "";
    const clip = decl.get("-webkit-background-clip") || decl.get("background-clip") || "";
    if (/text/.test(clip) && /gradient/.test(bg)) findings.push(hit("slop-gradient-text", decl.at, "gradient clipped to text", clip));
    const shadow = decl.get("box-shadow") || "";
    if (hardOffset(shadow)) findings.push(hit("slop-hard-offset-shadow", decl.at, "hard offset shadow", shadow));
    if (glow(shadow)) findings.push(hit("slop-glow-halo", decl.at, "wide coloured glow", shadow));
    const side = decl.get("border-left") || decl.get("border-right") || "";
    if (coloredBar(side)) findings.push(hit("slop-colored-side-bar", decl.at, "coloured side bar", side));
    const tracking = decl.get("letter-spacing") || "";
    const upper = decl.get("text-transform") || "";
    if (upper.trim() === "uppercase" && /[1-9]/.test(tracking)) findings.push(hit("slop-tracked-uppercase-kicker", decl.at, "tracked uppercase kicker", `${tracking} ${upper}`));
    if (purpleBlue(bg) || purpleBlue(decl.get("background-image") || "")) findings.push(hit("slop-purple-blue-gradient", decl.at, "purple-to-blue gradient", bg));
  }
  for (const item of model.classes) {
    const raw = item.variants.concat(item.base).join(" ");
    if (item.base === "bg-clip-text" || item.base === "text-transparent") {
      const mates = model.classes.filter((c) => c.group === item.group).map((c) => c.base);
      if (mates.includes("bg-clip-text") && mates.some((c) => c.startsWith("from-") || c.startsWith("bg-gradient"))) {
        findings.push(hit("slop-gradient-text", item, "gradient text utility", item.raw));
      }
    }
    if (/^from-|^to-|^via-/.test(item.base) && purpleBlue(raw)) findings.push(hit("slop-purple-blue-gradient", item, "purple-to-blue gradient", item.raw));
    void raw;
  }
  for (const node of model.texts) {
    const text = node.text ?? "";
    if (/\S[→←➜▶►➔]/.test(text) || /[→←➜▶►➔]\S/.test(text)) findings.push(hit("slop-glued-arrow", node, "arrow glued to a word", text.trim().slice(0, 80)));
    if (/\S\s*[·•]\s*\S/.test(text)) findings.push(hit("slop-middle-dot-metadata", node, "middle-dot metadata", text.trim().slice(0, 80)));
    if (emojiOnly(text) || (node.tag && /^(button|i|span|Pressable|Text)$/.test(node.tag) && emojiOnly(text))) {
      findings.push(hit("slop-emoji-icons", node, "emoji used as an icon", text.trim()));
    }
    if (!node.sample && placeholder(text)) findings.push(hit("slop-placeholder-proof", node, "placeholder copy", text.trim().slice(0, 80)));
    if (!node.waiver) {
      for (const word of lists().en) if (containsWord(text, word, false)) findings.push(hit("copy-filler", node, `filler word “${word}”`, word));
      for (const word of lists().fr) if (containsWord(text, word, false)) findings.push(hit("copy-filler", node, `filler word “${word}”`, word));
      for (const word of lists().ar) if (containsWord(text, word, true)) findings.push(hit("copy-filler", node, `filler word “${word}”`, word));
    }
  }
  return dedupe(findings);
}

function groupRules(decls) {
  const groups = [];
  let current = null;
  let key = null;
  for (const d of decls) {
    const id = `${d.selector}|${(d.at ?? []).join("|")}`;
    if (id !== key) {
      const map = new Map();
      current = { at: d, map, get: (p) => map.get(p) || "" };
      groups.push(current);
      key = id;
    }
    current.map.set(d.property, d.value);
    current.at = d;
  }
  return groups;
}

function hardOffset(value) {
  const m = /(-?\d+)px\s+(-?\d+)px(?:\s+(-?\d+)px)?/.exec(value);
  if (!m) return false;
  const blur = m[3] == null ? 0 : Number(m[3]);
  return blur === 0 && (Math.abs(Number(m[1])) >= 2 || Math.abs(Number(m[2])) >= 2);
}

function glow(value) {
  const m = /(-?\d+)(?:px)?\s+(-?\d+)(?:px)?\s+(\d+)px/.exec(value);
  if (!m || Number(m[3]) < 20) return false;
  return /#[0-9a-fA-F]{3,8}|rgb|hsl|purple|violet|blue|indigo/.test(value) && !/#(?:000|fff|808080)\b/i.test(value);
}

function coloredBar(value) {
  const width = /(\d+)px/.exec(value);
  if (!width || Number(width[1]) < 3) return false;
  return /#[0-9a-fA-F]{3,8}|rgb|hsl|purple|indigo|red|blue|green/.test(value);
}

function purpleBlue(value) {
  if (!/gradient/.test(value) && !/from-|to-/.test(value)) return false;
  const words = /purple|violet|indigo/.test(value) && /blue|sky|cyan/.test(value);
  const hexes = [...value.matchAll(/#(?:[0-9a-fA-F]{6}|[0-9a-fA-F]{3})\b/g)].map((m) => hue(m[0])).filter((h) => h != null);
  const purple = hexes.some((h) => h >= 250 && h <= 300);
  const blue = hexes.some((h) => h >= 190 && h < 250);
  return words || (purple && blue);
}

function emojiOnly(text) {
  const t = text.trim();
  if (!t) return false;
  return /^(\p{Extended_Pictographic}\uFE0F?(?:\u200D\p{Extended_Pictographic}\uFE0F?)*)+$/u.test(t.replace(/\s/g, ""));
}

function placeholder(text) {
  return /\blorem\b/i.test(text) || /john doe/i.test(text) || /\bacme\b/i.test(text) || text.includes("★★★★★") || /\[testimonial\]/i.test(text);
}

function hit(ruleId, pos, message, snippet) {
  return { ruleId, line: pos.line ?? 1, column: pos.column ?? 1, message, snippet };
}

function dedupe(findings) {
  const seen = new Set();
  return findings.filter((f) => {
    const key = `${f.ruleId}:${f.line}:${f.snippet}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}
