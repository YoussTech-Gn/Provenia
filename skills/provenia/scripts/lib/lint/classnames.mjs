// Tailwind-style class splitting and classification.
// Unknown classes are ignored by callers; nothing here guesses a meaning for them.
// The rejected-utility names are the ones fact NW-07 names. This is not a copy of an upstream document.

import { splitClasses } from "./util.mjs";

const PALETTES = ["slate", "gray", "zinc", "neutral", "stone", "red", "orange", "amber", "yellow", "lime", "green", "emerald", "teal", "cyan", "sky", "blue", "indigo", "violet", "purple", "fuchsia", "pink", "rose"];
const PLAIN = ["white", "black", "transparent", "current"];

// Utilities fact NW-07 names as rejected on native. Prefix `order-` covers the scale.
export const REJECTED_EXACT = new Set(["w-fit", "fixed", "overflow-auto", "inset-auto", "border-none"]);

const STEP_PREFIX = /^(p|px|py|pt|pr|pb|pl|ps|pe|m|mx|my|mt|mr|mb|ml|ms|me|w|h|size|gap|min-w|min-h|max-w|max-h|basis|inset|top|bottom|left|right|start|end|rounded)-(\d+|px)$/;

export function splitUtility(raw) {
  const variants = [];
  let buf = "";
  let depth = 0;
  for (const c of raw) {
    if (c === "[" || c === "(") depth++;
    else if ((c === "]" || c === ")") && depth > 0) depth--;
    else if (c === ":" && depth === 0) {
      variants.push(buf);
      buf = "";
      continue;
    }
    buf += c;
  }
  return { variants, base: buf };
}

export function classify(raw) {
  const { variants, base } = splitUtility(raw);
  const arbitrary = base.includes("[");
  const stepMatch = STEP_PREFIX.exec(base);
  const step = stepMatch ? (stepMatch[2] === "px" ? 0.25 : Number(stepMatch[2])) : null;
  const pixels = step == null ? null : stepMatch[2] === "px" ? 1 : step * 4;
  return {
    raw,
    variants,
    base,
    arbitrary,
    physical: isPhysical(base),
    webPhysical: isWebPhysical(base),
    nwPhysical: isNwPhysical(base),
    logical: isLogical(base),
    palette: paletteOf(base),
    darkPair: isDarkPair(base),
    step,
    pixels,
    stepPrefix: stepMatch ? stepMatch[1] : null,
    rejected: isRejected(base),
    insetStartEnd: /^(start|end)-/.test(base),
    borderInline: /^border-[se](-|$)/.test(base),
    textAlign: ["text-left", "text-right", "text-start", "text-end"].includes(base) ? base : null,
    replacement: physicalReplacement(base),
  };
}

export function classesFrom(text) {
  return splitClasses(text).map(classify);
}

function isWebPhysical(base) {
  return /^(ml|mr|pl|pr)-/.test(base)
    || /^(left|right)-/.test(base)
    || base === "text-left" || base === "text-right"
    || /^rounded-[lr](-|$)/.test(base)
    || /^border-[lr](-|$)/.test(base)
    || base === "float-left" || base === "float-right";
}

// text-left/right are not "physical → logical" on native: NW-04 says left/right are valid textAlign
// values there and start/end are dropped, so they get their own rule (nw-text-align-physical).
function isNwPhysical(base) {
  return (isWebPhysical(base) && base !== "text-left" && base !== "text-right") || /^scroll-(ml|mr|pl|pr)-/.test(base);
}

function isPhysical(base) {
  return isNwPhysical(base)
    || /^rounded-[tb][lr](-|$)/.test(base)
    || /^border-[xy](-|$)/.test(base);
}

function isLogical(base) {
  return /^(ms|me|ps|pe)-/.test(base)
    || /^(start|end)-/.test(base)
    || base === "text-start" || base === "text-end"
    || /^rounded-[se](-|$)/.test(base)
    || /^rounded-(ss|se|es|ee)(-|$)/.test(base)
    || /^border-[se](-|$)/.test(base)
    || base === "float-start" || base === "float-end"
    || /^scroll-(ms|me|ps|pe)-/.test(base);
}

export function physicalReplacement(base) {
  return base
    .replace(/^scroll-ml-/, "scroll-ms-")
    .replace(/^scroll-mr-/, "scroll-me-")
    .replace(/^scroll-pl-/, "scroll-ps-")
    .replace(/^scroll-pr-/, "scroll-pe-")
    .replace(/^ml-/, "ms-")
    .replace(/^mr-/, "me-")
    .replace(/^pl-/, "ps-")
    .replace(/^pr-/, "pe-")
    .replace(/^left-/, "start-")
    .replace(/^right-/, "end-")
    .replace(/^text-left$/, "text-start")
    .replace(/^text-right$/, "text-end")
    .replace(/^rounded-l(-|$)/, "rounded-s$1")
    .replace(/^rounded-r(-|$)/, "rounded-e$1")
    .replace(/^border-l(-|$)/, "border-s$1")
    .replace(/^border-r(-|$)/, "border-e$1")
    .replace(/^float-left$/, "float-start")
    .replace(/^float-right$/, "float-end");
}

function paletteOf(base) {
  const m = /^(?:bg|text|border|fill|stroke|from|to|via|ring|outline|decoration|caret|accent|shadow)-(.+)$/.exec(base);
  if (!m) return null;
  const rest = m[1];
  if (PLAIN.includes(rest)) return rest;
  for (const name of PALETTES) {
    if (rest === name || rest.startsWith(`${name}-`)) return name;
  }
  return null;
}

function isDarkPair(base) {
  return base === "bg-white" || base === "bg-black" || base === "text-black" || base === "text-white"
    || /^bg-gray-/.test(base) || /^bg-slate-/.test(base);
}

export function isRejected(base) {
  return REJECTED_EXACT.has(base) || /^order-/.test(base);
}

const COLOR_ARBITRARY = /\[#(?:[0-9a-fA-F]{3,8})\]|\[(?:rgb|hsl|oklab|oklch)/;
const LENGTH_ARBITRARY = /\[-?\d*\.?\d+(px|rem|em|%|vh|vw)\]/;

export function arbitraryKind(base) {
  if (!base.includes("[")) return null;
  if (COLOR_ARBITRARY.test(base)) return "color";
  if (LENGTH_ARBITRARY.test(base)) return "spacing";
  return "other";
}
