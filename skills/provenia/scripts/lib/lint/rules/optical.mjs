// Optical-craft leads. A finding requires literal text and literal styling in the same file.
// Anything dynamic, or styled only by a class this file does not define, stays silent.
// Dark elevation pairs only these names, same prefix: base `surface` or `surface-base`
// (prefer `surface` when both exist) and `bg` or `bg-base`, against `elevated`, `raised`,
// `overlay`, `1` and `2`. Any other name stays silent. Literal colours only.
import { parseColor, relativeLuminance } from "../../color.mjs";
import { parseObject } from "../tokenize.mjs";
import { locator } from "../util.mjs";

const CURRENCY = "USD|EUR|GBP|SAR|AED|EGP|QAR|MAD";
const SYMBOL = "[$€£¥₹₩₪₫฿₽]";
const PRICE = new RegExp(`(?:${SYMBOL}|${CURRENCY})\\s*\\d|\\d[\\d.,\\s]*\\s*(?:${SYMBOL}|${CURRENCY})`);
const NUMERIC = /^[+-]?(?:\d{1,3}(?:[ \u00A0,]\d{3})+|\d+)(?:[.,]\d+)?%?$/;
const UTILITY = /^(?:tabular-nums|proportional-nums|lining-nums|oldstyle-nums|text-balance|flex|grid|block|inline|inline-block|hidden|absolute|relative|fixed|sticky|contents|sr-only)$|^[a-z][\w-]*-[\w[\]().%/]+$/;
const FONT_KEY = /^(?:fontVariant|font-variant|fontVariantNumeric|font-variant-numeric)$/;

const SURFACE_PREFIX = ["surface", "bg"];
const ELEVATED_SUFFIX = ["elevated", "raised", "overlay", "1", "2"];

export function run(model) {
  return [...tabularFindings(model), ...elevationFindings(model), ...concentricFindings(model), ...headingFindings(model)];
}

function tabularFindings(model) {
  const own = ownText(model);
  const findings = [];
  for (const el of model.elements) {
    if (!classReadable(el) || !styleReadable(el, model) || !classesDefined(el, model)) continue;
    const props = styleProps(el, model);
    if (props.some((p) => p.dynamic && FONT_KEY.test(String(p.key)))) continue;
    const direct = directText(el, own);
    const full = fullText(el, own);
    const reason = reasonFor(el, model, direct, full);
    if (!reason) continue;
    if (hasTabular(el, model, props)) continue;
    findings.push({
      ruleId: "opt-tabular-nums-missing",
      line: el.line,
      column: el.column,
      message: `${reason} without tabular-nums`,
      snippet: (direct || full).slice(0, 80),
    });
  }
  return findings;
}

function reasonFor(el, model, direct, full) {
  if (PRICE.test(direct)) return "price or currency";
  if (el.tag.toLowerCase() === "td" && numeric(full)) return "numeric table cell";
  if (liveRole(el) && /\d/.test(full)) return "live counter or timer";
  if (!liveRole(el) && ancestors(el, model).some(liveRole) && /\d/.test(direct)) return "live counter or timer";
  return null;
}

function numeric(text) {
  const t = text.trim();
  return NUMERIC.test(t) && /\d/.test(t);
}

function liveRole(el) {
  if (el.attrs.some((a) => a.name === "aria-live" || a.name === "accessibilityLiveRegion")) return true;
  const role = el.attrs.find((a) => a.name === "role");
  return role?.value === "timer";
}

function hasTabular(el, model, props) {
  if (classBases(el).includes("tabular-nums")) return true;
  if (props.some(propTabular)) return true;
  const chain = [el, ...ancestors(el, model)];
  for (const node of chain) {
    if (node !== el && classBases(node).includes("tabular-nums")) return true;
    if (node !== el && styleProps(node, model).some(propTabular)) return true;
  }
  for (const decl of model.declarations) {
    if (decl.inline) continue;
    if (decl.property !== "font-variant-numeric" && decl.property !== "font-variant") continue;
    if (!String(decl.value).includes("tabular-nums")) continue;
    if (chain.some((node) => selectorHits(decl.selector, node))) return true;
  }
  return false;
}

function propTabular(prop) {
  if (!FONT_KEY.test(String(prop.key))) return false;
  if (prop.kind === "array" && prop.items) {
    return prop.items.some((item) => String(item.value ?? item.raw ?? "").includes("tabular-nums"));
  }
  return String(prop.value ?? prop.raw ?? "").includes("tabular-nums");
}

function classReadable(el) {
  const attr = el.attrs.find((a) => a.name === "class" || a.name === "className");
  if (!attr) return true;
  if (attr.kind === "string") return true;
  const text = attr.value.trim();
  if ((text.startsWith("'") && text.endsWith("'")) || (text.startsWith('"') && text.endsWith('"'))) return true;
  if (text.startsWith("`") && !text.includes("${")) return true;
  return false;
}

function styleReadable(el, model) {
  const attr = el.attrs.find((a) => a.name === "style");
  if (!attr) return true;
  if (attr.kind === "string") return true;
  const text = attr.value.trim();
  if (text.startsWith("{")) return model.styleObjects.some((o) => o.origin === "inline" && o.group === el.index);
  if (/^(?:styles|s)\.[A-Za-z_][\w]*$/.test(text)) return Array.isArray(el.boundStyle);
  return false;
}

function classesDefined(el, model) {
  for (const base of classBases(el)) {
    if (UTILITY.test(base)) continue;
    const defined = model.declarations.some((d) => !d.inline && selectorHasClass(d.selector, base));
    if (!defined) return false;
  }
  return true;
}

function classBases(el) {
  return el.classes.map((raw) => raw.split(":").pop());
}

function styleProps(el, model) {
  const inline = model.styleObjects.find((o) => o.origin === "inline" && o.group === el.index);
  return [...(inline?.properties ?? []), ...(el.boundStyle ?? [])];
}

function selectorHasClass(selector, name) {
  return String(selector).split(",").some((part) => {
    const body = part.trim().replace(/::?[a-zA-Z-]+(?:\([^)]*\))?/g, "");
    return body.split(".").slice(1).some((chunk) => chunk.replace(/[#:\s].*$/, "") === name);
  });
}

function selectorHits(selector, el) {
  return String(selector).split(",").some((part) => simpleHit(part.trim(), el));
}

function simpleHit(sel, el) {
  if (!sel || /[>+~\s[\]]/.test(sel)) return false;
  const body = sel.replace(/::?[a-zA-Z-]+(?:\([^)]*\))?/g, "");
  if (!body) return false;
  let i = 0;
  const tag = /^[A-Za-z*][\w-]*/.exec(body);
  if (tag) {
    if (tag[0] !== "*" && tag[0].toLowerCase() !== el.tag.toLowerCase()) return false;
    i = tag[0].length;
  }
  let saw = Boolean(tag);
  const classes = classBases(el);
  while (i < body.length) {
    if (body[i] === ".") {
      const m = /^\.(-?[_a-zA-Z]+[_a-zA-Z0-9-]*)/.exec(body.slice(i));
      if (!m || !classes.includes(m[1])) return false;
      i += m[0].length;
      saw = true;
      continue;
    }
    if (body[i] === "#") {
      const m = /^#(-?[_a-zA-Z]+[_a-zA-Z0-9-]*)/.exec(body.slice(i));
      const id = el.attrs.find((a) => a.name === "id");
      if (!m || id?.value !== m[1]) return false;
      i += m[0].length;
      saw = true;
      continue;
    }
    return false;
  }
  return saw;
}

function ancestors(el, model) {
  const byIndex = new Map(model.elements.map((node) => [node.index, node]));
  const chain = [];
  let current = el;
  while (current.parentIndex != null) {
    const parent = byIndex.get(current.parentIndex);
    if (!parent || chain.includes(parent)) break;
    chain.push(parent);
    current = parent;
  }
  return chain;
}

function ownText(model) {
  const own = new Map(model.elements.map((el) => [el, []]));
  for (const text of model.texts) {
    if (text.attr) continue;
    const at = text.line * 1e6 + (text.column ?? 0);
    let owner = null;
    for (const el of model.elements) {
      if (el.line * 1e6 + (el.column ?? 0) < at) owner = el;
      else break;
    }
    if (owner) own.get(owner).push(text.text);
  }
  return own;
}

function directText(el, own) {
  if ((el.text || "").trim()) return el.text.trim();
  return (own.get(el) ?? []).join(" ").trim();
}

function fullText(el, own) {
  const parts = [directText(el, own)];
  for (const child of el.children ?? []) parts.push(fullText(child, own));
  return parts.filter(Boolean).join(" ").trim();
}

function elevationFindings(model) {
  const findings = [];
  for (const group of elevationGroups(model)) {
    for (const pair of elevationPairs(group)) {
      const baseName = pair.base.name.replace(/^--/, "");
      const elevName = pair.elev.name.replace(/^--/, "");
      findings.push({
        ruleId: "opt-dark-elevation-flat",
        line: pair.elev.line,
        column: pair.elev.column,
        message: `${elevName} luminance ${pair.elevLum} is not above ${baseName} luminance ${pair.baseLum}`,
        snippet: elevName,
      });
    }
  }
  return findings;
}

function elevationGroups(model) {
  const named = fileNamedDark(model.filename);
  const groups = named ? cssGroups(model, true) : cssGroups(model, false);
  if (named && model.config && typeof model.config === "object") groups.push(objectTokens(model.config, 1));
  else groups.push(...jsonDark(model));
  groups.push(...jsDarkObjects(model));
  return groups.filter((group) => group.length);
}

function cssGroups(model, wholeFile) {
  const groups = new Map();
  for (const decl of model.declarations) {
    if (!String(decl.property).startsWith("--")) continue;
    const key = wholeFile ? "file" : darkSelectorKey(decl);
    if (!key) continue;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push({ name: decl.property, value: decl.value, line: decl.line, column: decl.column });
  }
  return [...groups.values()];
}

function darkSelectorKey(decl) {
  const at = (decl.at ?? []).join(" ");
  const sel = decl.selector ?? "";
  const media = /prefers-color-scheme\s*:\s*dark/.test(at);
  const classDark = /(^|[\s>+~,])\.dark(?=$|[\s.#:[>+~,])/.test(sel);
  const dataDark = /\[data-theme\s*=\s*["']?dark["']?\]/.test(sel);
  if (!media && !classDark && !dataDark) return null;
  return `${at}|${sel}`;
}

function jsonDark(model) {
  if (!model.filename.endsWith(".json") || !model.config || typeof model.config !== "object" || Array.isArray(model.config)) return [];
  if (fileNamedDark(model.filename)) return [];
  const dark = model.config.dark;
  if (!dark || typeof dark !== "object" || Array.isArray(dark)) return [];
  return [objectTokens(dark, lineOf(model.source, "\"dark\"") || lineOf(model.source, "dark"))];
}

function objectTokens(obj, line) {
  const tokens = [];
  for (const [name, value] of Object.entries(obj)) {
    if (typeof value === "string" || typeof value === "number") tokens.push({ name, value: String(value), line, column: 1 });
  }
  return tokens;
}

function jsDarkObjects(model) {
  if (!/\.(tsx?|jsx?|mjs|cjs)$/.test(model.filename)) return [];
  const source = model.masked;
  const loc = locator(model.source);
  const groups = [];
  const re = /\bdark\b\s*(?:=|:)\s*\{/g;
  let match;
  while ((match = re.exec(source))) {
    const brace = match.index + match[0].lastIndexOf("{");
    let obj;
    try { obj = parseObject(source, brace, loc); } catch { continue; }
    const tokens = [];
    for (const prop of obj.props ?? []) {
      if (prop.dynamic || prop.kind !== "string") continue;
      tokens.push({ name: prop.key, value: prop.value, line: prop.line, column: prop.column });
    }
    if (tokens.length) groups.push(tokens);
    re.lastIndex = obj.end ?? re.lastIndex;
  }
  return groups;
}

function fileNamedDark(path) {
  const base = String(path).split(/[/\\]/).pop() ?? "";
  const stem = base.replace(/\.[^.]+$/, "");
  return /(^|[._-])dark([._-]|$)/i.test(stem);
}

function elevationPairs(tokens) {
  const byName = new Map();
  for (const token of tokens) {
    const name = token.name.replace(/^--/, "").toLowerCase();
    if (!byName.has(name)) byName.set(name, token);
  }
  const pairs = [];
  for (const prefix of SURFACE_PREFIX) {
    const base = byName.get(prefix) ?? byName.get(`${prefix}-base`);
    if (!base) continue;
    const baseLum = luminanceOf(base.value);
    if (baseLum == null) continue;
    for (const suffix of ELEVATED_SUFFIX) {
      const elev = byName.get(`${prefix}-${suffix}`);
      if (!elev) continue;
      const elevLum = luminanceOf(elev.value);
      if (elevLum == null) continue;
      if (elevLum <= baseLum) pairs.push({ base, elev, baseLum, elevLum });
    }
  }
  return pairs;
}

function luminanceOf(value) {
  try {
    return Math.round(relativeLuminance(parseColor(String(value).trim())) * 10000) / 10000;
  } catch {
    return null;
  }
}

function lineOf(source, needle) {
  const at = source.indexOf(needle);
  if (at < 0) return 1;
  return source.slice(0, at).split("\n").length;
}

function concentricFindings(model) {
  const findings = [];
  for (const parent of model.elements) {
    const props = styleProps(parent, model);
    if (props.some((p) => p.dynamic && /^(?:border-radius|padding)/.test(kebab(p.key)))) continue;
    const outer = lengthOf(props, "border-radius");
    const padding = uniformPadding(props);
    if (outer == null || padding == null) continue;
    for (const child of parent.children ?? []) {
      const childProps = styleProps(child, model);
      if (childProps.some((p) => p.dynamic && kebab(p.key) === "border-radius")) continue;
      const inner = lengthOf(childProps, "border-radius");
      if (inner == null) continue;
      if (inner < outer && outer === inner + padding) continue;
      findings.push({
        ruleId: "opt-concentric-radius-drift",
        line: child.line,
        column: child.column,
        message: `inner radius ${inner}, outer radius ${outer}, padding ${padding}`,
        snippet: String(inner),
      });
    }
  }
  return findings;
}

function headingFindings(model) {
  const findings = [];
  for (const el of model.elements) {
    if (!/^h[12]$/i.test(el.tag)) continue;
    if (!classReadable(el) || !styleReadable(el, model) || !classesDefined(el, model)) continue;
    const props = styleProps(el, model);
    if (props.some((p) => p.dynamic)) continue;
    const css = model.declarations.filter((d) => !d.inline && selectorHits(d.selector, el));
    if (props.length === 0 && classBases(el).length === 0 && css.length === 0) continue;
    if (classBases(el).includes("text-balance")) continue;
    if (props.some((p) => kebab(p.key) === "text-wrap" && String(p.value).includes("balance"))) continue;
    if (css.some((d) => d.property === "text-wrap" && String(d.value).includes("balance"))) continue;
    findings.push({
      ruleId: "opt-heading-wrap-balance",
      line: el.line,
      column: el.column,
      message: `${el.tag.toLowerCase()} styles do not set text-wrap: balance`,
      snippet: el.tag.toLowerCase(),
    });
  }
  return findings;
}

function uniformPadding(props) {
  const shorthand = props.find((p) => kebab(p.key) === "padding");
  if (shorthand) return oneLength(shorthand);
  const four = ["padding-top", "padding-right", "padding-bottom", "padding-left"].map((name) => oneLength(props.find((p) => kebab(p.key) === name)));
  if (four.every((n) => n != null) && four.every((n) => n === four[0])) return four[0];
  const horizontal = oneLength(props.find((p) => kebab(p.key) === "padding-horizontal"));
  const vertical = oneLength(props.find((p) => kebab(p.key) === "padding-vertical"));
  if (horizontal != null && vertical != null && horizontal === vertical) return horizontal;
  return null;
}

function lengthOf(props, name) {
  return oneLength(props.find((p) => kebab(p.key) === name));
}

function oneLength(prop) {
  if (!prop || prop.dynamic) return null;
  if (prop.kind === "number" && Number.isFinite(prop.value)) return prop.value;
  const text = String(prop.value ?? "").trim();
  const match = /^(-?\d+(?:\.\d+)?)(px)?$/.exec(text);
  return match ? Number(match[1]) : null;
}

function kebab(key) {
  return String(key).replace(/[A-Z]/g, (char) => `-${char.toLowerCase()}`);
}
