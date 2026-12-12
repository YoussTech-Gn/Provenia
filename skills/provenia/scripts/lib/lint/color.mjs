// OKLab distance, scaled by 100 so a difference of 5 matches the token-nearest band.
// Conversion follows Björn Ottosson's published sRGB → OKLab matrices.

export function parseHex(input) {
  let hex = String(input).trim().replace(/^#/, "");
  if (hex.length === 3 || hex.length === 4) hex = [...hex].map((c) => c + c).join("");
  if (hex.length !== 6 && hex.length !== 8) return null;
  const n = Number.parseInt(hex.slice(0, 6), 16);
  if (!Number.isFinite(n)) return null;
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}

function lin(channel) {
  const x = channel / 255;
  return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
}

export function oklab(hex) {
  const rgb = parseHex(hex);
  if (!rgb) return null;
  const r = lin(rgb.r);
  const g = lin(rgb.g);
  const b = lin(rgb.b);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return {
    L: 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    a: 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    b: 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  };
}

// Euclidean OKLab distance times 100. The token-nearest band is 5 on this scale.
export function deltaE(hexA, hexB) {
  const A = oklab(hexA);
  const B = oklab(hexB);
  if (!A || !B) return null;
  return Math.hypot(A.L - B.L, A.a - B.a, A.b - B.b) * 100;
}

export function hue(hex) {
  const rgb = parseHex(hex);
  if (!rgb) return null;
  const r = rgb.r / 255;
  const g = rgb.g / 255;
  const b = rgb.b / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;
  if (d === 0) return null;
  let h;
  if (max === r) h = ((g - b) / d) % 6;
  else if (max === g) h = (b - r) / d + 2;
  else h = (r - g) / d + 4;
  if (h < 0) h += 6;
  return h * 60;
}

const NAMED = {
  black: "#000000", white: "#ffffff", red: "#ff0000", blue: "#0000ff", green: "#008000",
  purple: "#800080", violet: "#ee82ee", indigo: "#4b0082", orange: "#ffa500", yellow: "#ffff00",
  gray: "#808080", grey: "#808080", transparent: null, currentcolor: null,
};

export function colorTokensIn(value) {
  const found = [];
  const text = String(value);
  for (const m of text.matchAll(/#(?:[0-9a-fA-F]{3,4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})\b/g)) found.push(m[0]);
  for (const m of text.matchAll(/\b(black|white|red|blue|green|purple|violet|indigo|orange|yellow|gray|grey)\b/gi)) {
    const hex = NAMED[m[1].toLowerCase()];
    if (hex) found.push(hex);
  }
  return found;
}

export function nearestToken(hex, tokens, limit = 5) {
  let best = null;
  for (const token of tokens) {
    if (token.kind && token.kind !== "color") continue;
    const colors = colorTokensIn(token.value);
    for (const c of colors) {
      const d = deltaE(hex, c);
      if (d == null || d > limit) continue;
      if (!best || d < best.deltaE) best = { name: token.name, value: c, deltaE: round(d) };
    }
  }
  return best;
}

function round(n) {
  return Math.round(n * 100) / 100;
}
