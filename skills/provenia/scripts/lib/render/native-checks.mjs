import { contrastRatio, relativeLuminance } from "../color.mjs";
import { parseBounds } from "./uitree.mjs";

const pass = (evidence = {}) => ({ status: "PASS", evidence });
const fail = (evidence) => ({ status: "FAIL", evidence });
const skip = (reason) => ({ status: "SKIPPED", reason });
const interactive = (screen) => screen.nodes.filter((node) => node.clickable);
const labels = (screen) => screen.nodes.filter((node) => node.text.trim());
const outsideX = ([left, , right], width) => left < 0 || right > width;
const intersects = (a, b) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];
const identifier = (node) => node.resourceId || node.text || node.contentDesc || node.bounds.join(",");
const violations = (nodes) => nodes.length ? fail({ nodes: nodes.map(identifier) }) : pass();
const arabic = (node) => /\p{Script=Arabic}/u.test(node.text);
// Pixel tolerance for position comparisons: 1 dp, never under 2 px. Android rounds layout
// positions to whole pixels, so a correctly mirrored or right-aligned element can be 1 px off.
const tolerance = (screen) => Math.max(2, Math.round((screen.density > 0 ? screen.density : 160) / 160));

export function parseInsets(output) {
  const bars = new Map();
  for (const line of output.split(/\r?\n/)) {
    const match = /\b(?:mType|type)=((?:status|navigation)Bars)\b.*?\b(?:mFrame|frame)=(?:Rect\((-?\d+),\s*(-?\d+)\s*-\s*(-?\d+),\s*(-?\d+)\)|(\[-?\d+,-?\d+\]\[-?\d+,-?\d+\])).*?\b(?:mVisible|visible)=(true|false)\b/.exec(line);
    if (!match) continue;
    const [, type, left, top, right, bottom, frame, visible] = match;
    const rect = parseBounds(frame ?? "[" + left + "," + top + "][" + right + "," + bottom + "]");
    if (!rect) return null;
    const value = visible === "true" ? rect : [];
    if (bars.has(type) && String(bars.get(type)) !== String(value)) return null;
    bars.set(type, value);
  }
  return bars.size === 2 ? [...bars.values()].filter((bounds) => bounds.length) : null;
}

function targetSize(screen) {
  if (!(screen.density > 0)) return skip("density-unavailable");
  const factor = 160 / screen.density;
  return violations(interactive(screen).filter(({ bounds: [left, top, right, bottom] }) =>
    (right - left) * factor < 48 || (bottom - top) * factor < 48));
}

function safeArea(screen) {
  if (!screen.insets) return skip("system-bar-insets-unreadable");
  return violations(interactive(screen).filter((node) => screen.insets.some((bar) => intersects(node.bounds, bar))));
}

function overflowX(screen) {
  return violations(screen.nodes.filter(({ bounds }) => outsideX(bounds, screen.width)));
}

function accessibleName(screen) {
  const named = new Set();
  for (const node of labels(screen)) {
    if (!node.clickable) {
      const parent = screen.nodes[node.parent];
      // Android can announce a grouped button's non-focusable child text.
      if (node.focusable === false && parent?.clickable) named.add(parent);
      continue;
    }
    for (let parent = node.parent; parent != null; parent = screen.nodes[parent].parent) named.add(screen.nodes[parent]);
  }
  return violations(interactive(screen).filter((node) => !node.text.trim() && !node.contentDesc.trim() && !named.has(node)));
}

function fontScaleOverflow(screen, baseline) {
  const overflow = screen.nodes.filter(({ bounds }) => outsideX(bounds, screen.width));
  const originals = labels(baseline), current = labels(screen);
  const lost = originals.filter(({ text, resourceId }) => !current.some((node) =>
    node.text === text && (!resourceId || node.resourceId === resourceId)));
  if (overflow.length || lost.length) return violations([...overflow, ...lost]);
  if (!originals.some((original) => current.some((node) =>
    node.resourceId === original.resourceId && node.text === original.text &&
    (node.bounds[2] - node.bounds[0] !== original.bounds[2] - original.bounds[0] ||
      node.bounds[3] - node.bounds[1] !== original.bounds[3] - original.bounds[1])))) {
    return skip("font-scale-change-unconfirmed");
  }
  return pass();
}

function dominant(colors) {
  let chosen, most = 0;
  for (const [color, count] of colors) {
    if (count > most) { chosen = color; most = count; }
  }
  return chosen;
}

const rgb = (color) => [color >>> 16, (color >>> 8) & 255, color & 255].map((channel) => channel / 255);
function sample(image, [left, top, right, bottom]) {
  if (left < 0 || top < 0 || right > image.width || bottom > image.height || right - left < 3 || bottom - top < 3) return null;
  const pixel = (x, y) => {
    const i = (y * image.width + x) * 4;
    const { data } = image;
    return data[i + 3] === 255 ? (data[i] << 16) | (data[i + 1] << 8) | data[i + 2] : null;
  };
  const count = (colors, color) => colors.set(color, (colors.get(color) ?? 0) + 1);
  const border = new Map(), inside = new Map(), colors = new Map();
  for (let y = top; y < bottom; y++) {
    for (let x = left; x < right; x++) {
      const color = pixel(x, y);
      if (color == null) return null;
      count(colors, color);
      if (x === left || x === right - 1 || y === top || y === bottom - 1) count(border, color);
      else count(inside, color);
    }
  }
  const background = dominant(border);
  inside.delete(background);
  const foreground = dominant(inside);
  if (foreground == null || inside.get(foreground) < 2 || colors.get(background) <= colors.get(foreground)) return null;
  let first = right, last = left;
  for (let y = top; y < bottom; y++) {
    for (let x = left; x < right; x++) {
      if (pixel(x, y) === foreground) { first = Math.min(first, x); last = Math.max(last, x); }
    }
  }
  return { foreground: rgb(foreground), background: rgb(background), leftGap: first - left, rightGap: right - last - 1 };
}

function contrast(screen) {
  const measured = [], unreadable = [];
  for (const node of labels(screen)) {
    const pixels = sample(screen.image, node.bounds);
    if (pixels) measured.push({ node: identifier(node), ratio: contrastRatio(pixels.foreground, pixels.background) });
    else unreadable.push(identifier(node));
  }
  // The tree does not expose font size or weight. Below 3:1 fails at any size (WCAG AA large
  // text). Between 3:1 and 4.5:1 the result depends on the size, so the check cannot decide.
  const below = measured.filter(({ ratio }) => ratio < 3);
  if (below.length) return fail({ below });
  if (!measured.length || unreadable.length) return skip("text-colors-unresolved");
  const undecided = measured.filter(({ ratio }) => ratio < 4.5);
  if (undecided.length) return { status: "SKIPPED", reason: "text-size-unknown", evidence: { undecided } };
  return pass({ measured });
}

function darkApplied(screen, baseline) {
  const transitions = [];
  for (const node of labels(baseline)) {
    const next = labels(screen).find((candidate) => candidate.text === node.text && candidate.resourceId === node.resourceId);
    const light = sample(baseline.image, node.bounds), dark = next && sample(screen.image, next.bounds);
    if (light && dark) transitions.push(relativeLuminance(light.background) > relativeLuminance(dark.background));
  }
  if (!transitions.length) return skip("appearance-colors-unresolved");
  return transitions.every(Boolean) ? pass() : fail({ darkBackgrounds: transitions.filter(Boolean).length });
}

function mirroredControls(screen, baseline) {
  const unique = (nodes, id) => {
    const matching = nodes.filter((node) => node.resourceId === id);
    return matching.length === 1 ? matching[0] : null;
  };
  const originals = interactive(baseline), current = interactive(screen), matched = [];
  const slack = 2 * tolerance(baseline);
  for (const node of originals) {
    if (!node.resourceId || !unique(originals, node.resourceId)) continue;
    const next = unique(current, node.resourceId);
    if (!next) continue;
    const [left, , right] = node.bounds, [rtlLeft, , rtlRight] = next.bounds;
    const ltrCenter = left + right, rtlCenter = rtlLeft + rtlRight;
    if (Math.abs(ltrCenter - baseline.width) <= slack) continue;
    matched.push({ id: node.resourceId, mirrored: Math.abs(ltrCenter - (2 * baseline.width - rtlCenter)) <= slack });
  }
  return matched;
}

function rtlApplied(screen, baseline) {
  if (!labels(screen).some(arabic)) return fail({ arabicText: false });
  const controls = mirroredControls(screen, baseline);
  if (!controls.length) return skip("rtl-direction-unresolved");
  return controls.some((control) => control.mirrored) ? pass() : fail({ mirroredControls: 0 });
}

function rtlMirror(screen, baseline) {
  const controls = mirroredControls(screen, baseline), mismatched = controls.filter(({ mirrored }) => !mirrored);
  if (mismatched.length) return fail({ controls: mismatched.map(({ id }) => id) });
  return controls.length >= 5 ? pass({ controls: controls.length }) : skip("fewer-than-five-matched-rtl-controls");
}

function rtlInkEdge(screen) {
  const samples = labels(screen).filter(arabic).map((node) => ({ node, pixels: sample(screen.image, node.bounds) }));
  // Fail only when the ink sits clearly nearer the left edge. Ink touching the right edge is
  // normal for a wrap-content view, and centred text has equal gaps within the tolerance.
  const slack = tolerance(screen);
  const bad = samples.filter(({ pixels }) => pixels && pixels.rightGap - pixels.leftGap > slack);
  if (bad.length) return violations(bad.map(({ node }) => node));
  return samples.length && samples.every(({ pixels }) => pixels) ? pass() : skip("arabic-ink-unresolved");
}

export const checks = Object.freeze({
  "mobile-target-size": targetSize,
  "mobile-safe-area": safeArea,
  "mobile-overflow-x": overflowX,
  "mobile-a11y-name": accessibleName,
  "mobile-font-scale-overflow": fontScaleOverflow,
  "mobile-contrast-light": contrast,
  "mobile-contrast-dark": contrast,
  "mobile-dark-applied": darkApplied,
  "mobile-rtl-not-applied": rtlApplied,
  "mobile-rtl-mirror": rtlMirror,
  "mobile-rtl-ink-edge": rtlInkEdge,
});
