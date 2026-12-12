// Literal extraction for token rules. Media-query preludes and SVG geometry never reach this helper.
import { colorTokensIn } from "./color.mjs";
import { kebab } from "./util.mjs";

export const DEFAULT_ALLOW = ["0", "0px", "auto", "none", "100%", "1fr", "inherit", "initial", "unset", "currentColor", "transparent"];

export function remainder(value) {
  return String(value)
    .replace(/var\(\s*--[\w-]+\s*(?:,[^)]*)?\)/g, " ")
    .replace(/url\([^)]*\)/g, " ");
}

export function allowed(value, allow) {
  const text = String(value).trim();
  return allow.has(text) || allow.has(text.toLowerCase());
}

export function colorsOf(value) {
  return colorTokensIn(remainder(value));
}

export function lengthsOf(value, allow) {
  const text = remainder(value);
  const found = [];
  for (const m of text.matchAll(/-?\d*\.?\d+(?:px|rem|em|vh|vw|vmin|vmax|ch|ex|pt|cm|mm|in|pc|%)\b/g)) {
    if (!allowed(m[0], allow)) found.push(m[0]);
  }
  return found;
}

export function durationsOf(value) {
  return [...remainder(value).matchAll(/\b\d*\.?\d+ms\b|\b\d*\.?\d+s\b/g)].map((m) => m[0]);
}

export function easingsOf(value) {
  const text = remainder(value);
  const found = [];
  if (/cubic-bezier\s*\(|\bsteps\s*\(/.test(text)) found.push(text.trim());
  for (const m of text.matchAll(/\b(ease-in-out|ease-in|ease-out|linear|ease)\b/g)) found.push(m[1]);
  return found;
}

export function lengthAxis(prop) {
  const p = kebab(prop);
  if (["flex", "opacity", "z-index", "font-weight", "scale", "flex-grow", "flex-shrink", "order", "elevation"].includes(p)) return null;
  if (p.includes("radius") || p === "border-curve") return "radius";
  if (p.includes("shadow") && p !== "shadow-color") return "shadow";
  if (["font-size", "line-height", "letter-spacing"].includes(p)) return "type";
  if (/^(margin|padding|gap|row-gap|column-gap|inset|top|right|bottom|left|width|height|min-width|max-width|min-height|max-height|flex-basis)/.test(p)) return "spacing";
  if (p.startsWith("border") && (p.includes("width") || p === "border" || /^border-(top|right|bottom|left|inline|block)/.test(p))) return "spacing";
  if (p.startsWith("translate")) return "spacing";
  return null;
}

export function isColorProp(prop) {
  const p = kebab(prop);
  if (p === "shadow-color" || p.endsWith("-color") || p === "color" || p === "background" || p === "fill" || p === "stroke" || p === "tint-color") return true;
  return false;
}

export function isTimingProp(prop) {
  const p = kebab(prop);
  return p.includes("transition") || p.includes("animation") || p.includes("timing") || p === "easing";
}

const PHYSICAL = {
  "margin-left": ["rtl-physical-margin-padding", "margin-inline-start"],
  "margin-right": ["rtl-physical-margin-padding", "margin-inline-end"],
  "padding-left": ["rtl-physical-margin-padding", "padding-inline-start"],
  "padding-right": ["rtl-physical-margin-padding", "padding-inline-end"],
  "border-left": ["rtl-physical-border", "border-inline-start"],
  "border-right": ["rtl-physical-border", "border-inline-end"],
  "border-left-width": ["rtl-physical-border", "border-inline-start-width"],
  "border-right-width": ["rtl-physical-border", "border-inline-end-width"],
  "border-left-color": ["rtl-physical-border", "border-inline-start-color"],
  "border-right-color": ["rtl-physical-border", "border-inline-end-color"],
  "border-left-style": ["rtl-physical-border", "border-inline-start-style"],
  "border-right-style": ["rtl-physical-border", "border-inline-end-style"],
  "border-top-left-radius": ["rtl-physical-radius", "border-start-start-radius"],
  "border-top-right-radius": ["rtl-physical-radius", "border-start-end-radius"],
  "border-bottom-left-radius": ["rtl-physical-radius", "border-end-start-radius"],
  "border-bottom-right-radius": ["rtl-physical-radius", "border-end-end-radius"],
  left: ["rtl-physical-inset", "inset-inline-start"],
  right: ["rtl-physical-inset", "inset-inline-end"],
};

const RN_PHYSICAL = {
  marginLeft: "marginStart",
  marginRight: "marginEnd",
  paddingLeft: "paddingStart",
  paddingRight: "paddingEnd",
  left: "start",
  right: "end",
  borderLeftWidth: "borderStartWidth",
  borderRightWidth: "borderEndWidth",
  borderLeftColor: "borderStartColor",
  borderRightColor: "borderEndColor",
  borderTopLeftRadius: "borderStartStartRadius",
  borderTopRightRadius: "borderStartEndRadius",
  borderBottomLeftRadius: "borderStartStartRadius",
  borderBottomRightRadius: "borderEndEndRadius",
};

export function cssPhysical(prop) {
  return PHYSICAL[kebab(prop)] ?? null;
}

export function rnPhysical(prop) {
  if (prop in RN_PHYSICAL) return RN_PHYSICAL[prop];
  const kebabbed = Object.keys(RN_PHYSICAL).find((k) => kebab(k) === kebab(prop));
  return kebabbed ? RN_PHYSICAL[kebabbed] : null;
}

export function opticalNudge(source, line) {
  const rows = source.split(/\n/);
  const around = rows.slice(Math.max(0, line - 3), Math.max(0, line - 1)).join("\n");
  return /\/\/|\/\*/.test(around);
}
