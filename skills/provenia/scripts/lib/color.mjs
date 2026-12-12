// Pure color math. RGB channels and alpha are in [0,1]; OKLab uses L in [0,1].
// Equations: WCAG 2.x, sRGB, and Bjorn Ottosson's 2020 OKLab definition
// (2021 precision update). Original implementation; no external code imported.
export const clamp = (n, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, n));
const number = (s) => {
  if (!/^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(s)) throw new Error(`invalid color number: ${s}`);
  return Number(s);
};
const component = (s, divisor) => clamp(s.endsWith("%") ? number(s.slice(0, -1)) / 100 : number(s) / divisor);

export function parseColor(text) {
  if (typeof text !== "string") throw new Error("color must be a string");
  const s = text.trim().toLowerCase();
  if (/^#[\da-f]+$/.test(s)) {
    let h = s.slice(1);
    if (![3, 4, 6, 8].includes(h.length)) throw new Error(`invalid hex color: ${text}`);
    if (h.length < 5) h = [...h].map((c) => c + c).join("");
    if (h.length === 6) h += "ff";
    return [0, 2, 4, 6].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
  }
  const m = /^(rgba?|hsla?)\((.*)\)$/.exec(s);
  if (!m) throw new Error(`unsupported color: ${text}`);
  const comma = m[2].includes(",");
  if (comma && m[2].includes("/")) throw new Error(`invalid color: ${text}`);
  const parts = comma ? m[2].split(",").map((v) => v.trim()) : m[2].trim().split(/\s*\/\s*|\s+/);
  if (![3, 4].includes(parts.length) || parts.some((v) => !v)) throw new Error(`invalid color: ${text}`);
  const alpha = parts.length === 4 ? component(parts[3], 1) : 1;
  if (m[1].startsWith("rgb")) return [...parts.slice(0, 3).map((v) => component(v, 255)), alpha];
  if (!parts[1].endsWith("%") || !parts[2].endsWith("%")) throw new Error("HSL saturation and lightness require percentages");
  const hue = /^([+-]?(?:\d+\.?\d*|\.\d+))(deg|grad|rad|turn)?$/.exec(parts[0]);
  if (!hue) throw new Error("invalid hue");
  const degrees = number(hue[1]) * ({ deg: 1, grad: 0.9, rad: 180 / Math.PI, turn: 360 }[hue[2] ?? "deg"]);
  const h = ((degrees % 360) + 360) % 360 / 60;
  const saturation = component(parts[1], 1), lightness = component(parts[2], 1);
  const c = (1 - Math.abs(2 * lightness - 1)) * saturation;
  const x = c * (1 - Math.abs(h % 2 - 1)), offset = lightness - c / 2;
  const rgb = h < 1 ? [c, x, 0] : h < 2 ? [x, c, 0] : h < 3 ? [0, c, x] : h < 4 ? [0, x, c] : h < 5 ? [x, 0, c] : [c, 0, x];
  return [...rgb.map((v) => v + offset), alpha];
}

export function toHex(rgb, alpha = false) {
  return "#" + rgb.slice(0, alpha ? 4 : 3).map((v) => Math.round(clamp(v) * 255).toString(16).padStart(2, "0")).join("").toUpperCase();
}
export const srgbToLinear = (c) => c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
export const linearToSrgb = (c) => c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055;
export function relativeLuminance(rgb) {
  const [r, g, b] = rgb.map(srgbToLinear);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
export function contrastRatio(a, b) {
  const x = relativeLuminance(a), y = relativeLuminance(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}
// Source-over in encoded sRGB, as used for CSS color compositing.
export function composite(fg, bg) {
  const fa = fg[3] ?? 1, ba = bg[3] ?? 1, alpha = fa + ba * (1 - fa);
  return [...[0, 1, 2].map((i) => alpha ? (fg[i] * fa + bg[i] * ba * (1 - fa)) / alpha : 0), alpha];
}
export function srgbToOklab(rgb) {
  const [r, g, b] = rgb.slice(0, 3).map(srgbToLinear);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
}
export function oklabToSrgb([L, a, b]) {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s].map(linearToSrgb);
}
export const deltaE76 = (a, b) => Math.hypot(...a.map((v, i) => v - b[i]));
export const deltaEOklab = (a, b) => 100 * deltaE76(a, b);
// CIELAB (D65) for Delta E 1976; do not pass OKLab coordinates to deltaE76.
export function srgbToLab(rgb) {
  const [r, g, b] = rgb.slice(0, 3).map(srgbToLinear);
  const f = (t) => t > (6 / 29) ** 3 ? Math.cbrt(t) : t / (3 * (6 / 29) ** 2) + 4 / 29;
  const x = f((0.4124564 * r + 0.3575761 * g + 0.1804375 * b) / 0.95047);
  const y = f(0.2126729 * r + 0.7151522 * g + 0.072175 * b);
  const z = f((0.0193339 * r + 0.119192 * g + 0.9503041 * b) / 1.08883);
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
}
