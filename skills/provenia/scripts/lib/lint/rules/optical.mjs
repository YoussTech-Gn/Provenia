// Optical-craft leads. A finding requires literal text and literal styling in the same file.
// Anything dynamic, or styled only by a class this file does not define, stays silent.

const CURRENCY = "USD|EUR|GBP|SAR|AED|EGP|QAR|MAD";
const SYMBOL = "[$€£¥₹₩₪₫฿₽]";
const PRICE = new RegExp(`(?:${SYMBOL}|${CURRENCY})\\s*\\d|\\d[\\d.,\\s]*\\s*(?:${SYMBOL}|${CURRENCY})`);
const NUMERIC = /^[+-]?(?:\d{1,3}(?:[ \u00A0,]\d{3})+|\d+)(?:[.,]\d+)?%?$/;
const UTILITY = /^(?:tabular-nums|proportional-nums|lining-nums|oldstyle-nums|text-balance|flex|grid|block|inline|inline-block|hidden|absolute|relative|fixed|sticky|contents|sr-only)$|^[a-z][\w-]*-[\w[\]().%/]+$/;
const FONT_KEY = /^(?:fontVariant|font-variant|fontVariantNumeric|font-variant-numeric)$/;

export function run(model) {
  return tabularFindings(model);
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
