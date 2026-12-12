import { UsageError } from "../args.mjs";
export const MANDATORY_WIDTHS = Object.freeze([320, 390, 768, 1024, 1440]);

export function resolveWidths(requested = [], media = [], mode = "auto") {
  const extra = typeof requested === "string" ? requested.split(",").map(Number) : requested;
  if (extra.some((n) => !Number.isInteger(n) || n < 1 || n > 10000)) throw new UsageError("widths must be integer CSS pixels in 1–10000");
  if (!["auto", "off"].includes(mode)) throw new UsageError("breakpoints must be auto or off");
  const selected = new Set([...MANDATORY_WIDTHS, ...extra]);
  if (selected.size > 16) throw new UsageError("custom and mandatory widths exceed the 16-width cap");
  const candidates = new Set();
  if (mode === "auto") for (const text of media) {
    for (const match of text.matchAll(/(?:min|max)-width\s*:\s*(\d*\.?\d+)\s*(px|em|rem)\b/gi)) {
      // CDP device metrics require integer CSS widths. The first integer at or
      // above a fractional boundary, and its predecessor, straddle it.
      const n = Math.ceil(Number(match[1]) * (match[2].toLowerCase() === "px" ? 1 : 16));
      for (const value of [n - 1, n]) if (value >= 1 && value <= 10000) candidates.add(value);
    }
  }
  const omitted = [];
  for (const width of [...candidates].sort((a, b) => a - b)) {
    if (selected.has(width)) continue;
    if (selected.size < 16) selected.add(width); else omitted.push(width);
  }
  return { widths: [...selected].sort((a, b) => a - b), omitted };
}

// Plain page function: CSSOM can deny cross-origin stylesheet access.
export function stylesheetMedia() {
  const media = [];
  const inaccessible = [];
  const visit = (rules) => {
    for (const rule of rules) {
      if (rule.media?.mediaText) media.push(rule.media.mediaText);
      if (rule.styleSheet) { try { visit(rule.styleSheet.cssRules); } catch { inaccessible.push(rule.href ?? "import"); } }
      else if (rule.cssRules) visit(rule.cssRules);
    }
  };
  for (const sheet of document.styleSheets) {
    try { if (sheet.media?.mediaText) media.push(sheet.media.mediaText); visit(sheet.cssRules); }
    catch { inaccessible.push(sheet.href ?? "inline"); }
  }
  return { media, inaccessible };
}
