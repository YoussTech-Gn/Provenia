// Metric-compatible substitutes that operating systems install in place of common proprietary fonts
// (fontconfig aliases on Linux: Croscore Arimo/Tinos/Cousine/Carlito/Caladea and Liberation).
// A rendered family is a fallback only if it is neither declared nor an alias of a declared family.
const TABLE = Object.freeze({
  arial: ["arimo", "liberation sans"],
  helvetica: ["arimo", "liberation sans"],
  "times new roman": ["tinos", "liberation serif"],
  times: ["tinos", "liberation serif"],
  "courier new": ["cousine", "liberation mono"],
  courier: ["cousine", "liberation mono"],
  calibri: ["carlito"],
  cambria: ["caladea"],
});

export function aliasesOf(family) {
  return TABLE[String(family).trim().toLowerCase()] ?? [];
}

// declared: lower-case family names from the computed font-family list.
// fonts: CSS.getPlatformFontsForNode result ({ familyName, glyphCount }).
export function fontOffenders(declared, fonts) {
  const accepted = new Set(declared.map((d) => d.toLowerCase()));
  for (const d of declared) for (const a of aliasesOf(d)) accepted.add(a);
  return fonts.filter((font) => font.glyphCount > 0 && !accepted.has(String(font.familyName).toLowerCase()));
}
