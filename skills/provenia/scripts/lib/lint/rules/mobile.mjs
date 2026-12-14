// React Native screen rules and the greppable mobile tells.
import { MAGIC_PADDING, kebab } from "../util.mjs";

const SECOND = [
  ["tamagui", /@tamagui\/|from\s+["']tamagui["']/],
  ["unistyles", /unistyles/],
  ["restyle", /@shopify\/restyle/],
  ["twrnc", /from\s+["']twrnc["']/],
  ["styled-components", /styled-components/],
];

export function run(model) {
  const findings = [];
  const safe = /useSafeAreaInsets|SafeAreaView|SafeAreaProvider|contentInsetAdjustmentBehavior/.test(model.source);
  for (const imp of model.imports) {
    if (imp.from === "react-native" && imp.names.includes("SafeAreaView")) {
      findings.push(hit("mobile-safearea-rn-import", imp, "SafeAreaView imported from react-native. Whether this React Native build deprecates it was not verified; prefer react-native-safe-area-context.", "SafeAreaView"));
    }
  }
  for (const el of model.elements) {
    if (/^Touchable(Opacity|Highlight|WithoutFeedback|NativeFeedback)$/.test(el.tag)) {
      findings.push(hit("mobile-touchable-legacy", el, `${el.tag} → Pressable`, el.tag));
    }
    if (el.tag === "TextInput" && !/KeyboardAvoidingView|react-native-keyboard-controller|automaticallyAdjustKeyboardInsets|keyboardShouldPersistTaps/.test(model.source)) {
      findings.push(hit("mobile-keyboard-unmanaged", el, "TextInput with no keyboard inset handling", "TextInput"));
    }
    const scaling = el.attrs.find((a) => a.name === "allowFontScaling");
    if (scaling && /false/.test(scaling.value)) findings.push(hit("mobile-font-scaling-disabled", scaling, "allowFontScaling={false}", "allowFontScaling={false}"));
    const cap = el.attrs.find((a) => a.name === "maxFontSizeMultiplier");
    if (cap && Number(cap.value) < 1.3) {
      findings.push({ ruleId: "mobile-font-scaling-disabled", line: cap.line, column: cap.column, message: `maxFontSizeMultiplier ${cap.value} is below 1.3`, snippet: cap.value, explicit: true, severity: "warn", certainty: "lead" });
    }
    if ((el.tag === "Pressable" || el.tag === "Button") && iconOnly(el) && !named(el)) {
      findings.push(hit("mobile-pressable-no-name", el, `${el.tag} icon has no accessibilityLabel or aria-label`, el.tag));
    }
    if (!safe && isRoot(el) && magicPadding(el, model)) {
      findings.push(hit("mobile-safearea-magic-padding", el, "fixed top or bottom padding stands in for a safe area", "padding"));
    }
    if (!safe && pinned(el, model)) findings.push(hit("mobile-absolute-no-inset", el, "absolute edge pin with no inset handling", "absolute"));
    const box = sizeOf(el, model);
    if ((el.tag === "Pressable" || el.tag === "Button") && box && underTarget(box, el)) {
      findings.push(hit("mobile-touch-target-static", el, `touch target ${box.width ?? "?"}×${box.height ?? "?"} is under the platform minimum`, `${box.width}x${box.height}`));
    }
    if (fixedHeight(el, model) && holdsText(el)) findings.push(hit("mobile-fixed-height-text", el, "fixed height on a container that holds Text", "height"));
  }
  if (/Text\.defaultProps\.allowFontScaling\s*=\s*false/.test(model.source)) {
    findings.push({ ruleId: "mobile-font-scaling-disabled", line: lineOf(model.source, "allowFontScaling"), column: 1, message: "Text.defaultProps.allowFontScaling = false", snippet: "allowFontScaling = false" });
  }
  if (/Alert\s*\.\s*alert\s*\(/.test(model.source)) {
    findings.push({ ruleId: "mobile-alert-routine", line: lineOf(model.source, "Alert"), column: 1, message: "Alert.alert used for feedback", snippet: "Alert.alert" });
  }
  for (const obj of model.styleObjects) {
    for (const prop of obj.properties) {
      if (["shadowColor", "shadowOffset", "shadowOpacity", "shadowRadius", "elevation"].includes(prop.key)) {
        findings.push(hit("mobile-legacy-shadow", prop, `${prop.key}: whether boxShadow needs the New Architecture on this React Native was not verified`, prop.key));
      }
    }
  }
  if (/headerShown\s*:\s*false/.test(model.source) && model.elements.some((e) => e.tag === "Text" && (e.text || "").trim())) {
    findings.push({ ruleId: "mobile-tell-custom-header", line: lineOf(model.source, "headerShown"), column: 1, message: "header hidden and the title is drawn as Text", snippet: "headerShown: false" });
  }
  const borders = countGreyBorders(model);
  if (borders >= 8) findings.push({ ruleId: "mobile-tell-wireframe-borders", line: 1, column: 1, message: `${borders} light-grey borders in one file`, snippet: "border" });
  const spacing = spacingLiterals(model);
  if (spacing.length >= 4) {
    const counts = new Map();
    for (const n of spacing) counts.set(n, (counts.get(n) ?? 0) + 1);
    const [value, n] = [...counts.entries()].sort((a, b) => b[1] - a[1])[0];
    if (n / spacing.length >= 0.7) findings.push({ ruleId: "mobile-tell-uniform-padding", line: 1, column: 1, message: `${value} is ${Math.round((n / spacing.length) * 100)}% of spacing literals`, snippet: String(value) });
  }
  const scales = pressScales(model);
  if (scales.length >= 2 && new Set(scales).size === 1) {
    findings.push({ ruleId: "mobile-tell-uniform-press-scale", line: 1, column: 1, message: `every pressable uses scale ${scales[0]}`, snippet: String(scales[0]) });
  }
  const lists = (model.source.match(/FlatList|SectionList|\.map\s*\(/g) ?? []).length;
  const entering = (model.source.match(/entering\s*=/g) ?? []).length;
  if (lists >= 2 && entering >= 2) findings.push({ ruleId: "mobile-tell-entrance-everywhere", line: lineOf(model.source, "entering"), column: 1, message: "entrance animation on every list", snippet: "entering" });
  findings.push(...continuousCorners(model));
  return dedupe(findings);
}

// NativeWind scale classes (rounded-2xl and the rest) are not literals: the theme can
// override them. Only rounded-[Npx] names a radius in the file.
function continuousCorners(model) {
  const findings = [];
  for (const obj of model.styleObjects) {
    const radiusProp = obj.properties.find((p) => p.key === "borderRadius");
    const radius = literalRadius(radiusProp);
    if (radius == null || radius < 16) continue;
    const curve = obj.properties.find((p) => p.key === "borderCurve");
    if (curve?.dynamic) continue;
    if (curve && String(curve.value) === "continuous") continue;
    const width = literalDim(obj.properties, "width");
    const height = literalDim(obj.properties, "height");
    if ((width != null && radius * 2 === width) || (height != null && radius * 2 === height)) continue;
    findings.push(hit("mobile-continuous-corners", radiusProp, `borderRadius ${radius} has no borderCurve: 'continuous'`, String(radius)));
  }
  for (const el of model.elements) {
    if (styleBindingDynamic(el)) continue;
    const props = propsOf(el, model);
    if (props.some((p) => p.key === "borderCurve" && p.dynamic)) continue;
    if (props.some((p) => p.key === "borderCurve" && String(p.value) === "continuous")) continue;
    for (const raw of el.classes) {
      const match = /^rounded-\[(\d+(?:\.\d+)?)px\]$/.exec(raw.split(":").pop());
      if (!match) continue;
      const radius = Number(match[1]);
      if (radius < 16) continue;
      findings.push(hit("mobile-continuous-corners", el, `rounded-[${radius}px] has no borderCurve: 'continuous'`, `rounded-[${radius}px]`));
    }
  }
  return findings;
}

function literalRadius(prop) {
  if (!prop || prop.dynamic) return null;
  if (prop.kind === "number" && Number.isFinite(prop.value)) return prop.value;
  if (prop.kind === "string" && /^\d+(?:\.\d+)?$/.test(String(prop.value).trim())) return Number(prop.value);
  return null;
}

function literalDim(props, key) {
  const prop = props.find((p) => p.key === key);
  return literalRadius(prop);
}

function styleBindingDynamic(el) {
  const attr = el.attrs.find((a) => a.name === "style");
  if (!attr || attr.kind !== "expr") return false;
  const text = attr.value.trim();
  if (text.startsWith("{")) return false;
  if (/^(?:styles|s)\.[A-Za-z_][\w]*$/.test(text)) return false;
  return true;
}

export function secondSystems(models, ctx) {
  const systems = new Set();
  if (ctx.stack?.styling?.system === "nativewind") systems.add("nativewind");
  for (const model of models) {
    if (model.styleObjects.some((o) => o.origin === "sheet")) systems.add("stylesheet");
    if (model.classes.length && ctx.stack?.styling?.system === "nativewind") systems.add("nativewind");
    for (const [name, re] of SECOND) if (re.test(model.source)) systems.add(name);
    for (const imp of model.imports) {
      if (imp.from === "nativewind") systems.add("nativewind");
      if (imp.from.includes("styled-components")) systems.add("styled-components");
      if (imp.from === "tamagui" || imp.from.startsWith("@tamagui/")) systems.add("tamagui");
    }
  }
  const libs = [...systems].filter((s) => s !== "stylesheet");
  const sheet = systems.has("stylesheet");
  const clash = libs.length >= 2 || (sheet && libs.some((s) => s !== "nativewind"));
  if (!clash) return [];
  return [{
    ruleId: "mobile-second-styling-system",
    line: 1,
    column: 1,
    file: models[0]?.filename,
    platform: "rn",
    message: `second styling system: ${[...systems].join(", ")}`,
    snippet: [...systems].join(","),
  }];
}

export function uiStyle(ctx, file) {
  const ui = ctx.stack?.expo?.userInterfaceStyle ?? null;
  if (!ctx.darkTokens) return [];
  if (ui && ui !== "light") return [];
  return [{
    ruleId: "mobile-config-ui-style",
    line: 1,
    column: 1,
    file,
    platform: "rn",
    message: `dark tokens exist but userInterfaceStyle is ${ui ?? "missing"}`,
    snippet: String(ui),
  }];
}

function isRoot(el) {
  return el.parentTag === "#root" || el.parentTag == null;
}

function magicPadding(el, model) {
  const props = propsOf(el, model);
  for (const prop of props) {
    const key = kebab(prop.key);
    if (!/^(padding|margin)-(top|bottom)$/.test(key) && !["paddingTop", "paddingBottom", "marginTop", "marginBottom"].includes(prop.key)) continue;
    const n = Number(prop.value);
    if (MAGIC_PADDING.has(n)) return true;
  }
  for (const raw of el.classes) {
    const m = /^(?:pt|pb|mt|mb)-(\d+)$/.exec(raw.split(":").pop());
    if (m && MAGIC_PADDING.has(Number(m[1]) * 4)) return true;
    const arb = /^(?:pt|pb|mt|mb)-\[(\d+)px\]$/.exec(raw.split(":").pop());
    if (arb && MAGIC_PADDING.has(Number(arb[1]))) return true;
  }
  return false;
}

function pinned(el, model) {
  const classes = el.classes.map((c) => c.split(":").pop());
  if (classes.includes("absolute") && classes.some((c) => c === "bottom-0" || c === "top-0" || c === "inset-x-0")) return true;
  const props = propsOf(el, model);
  const pos = props.find((p) => p.key === "position");
  if (pos && String(pos.value).includes("absolute")) {
    if (props.some((p) => (p.key === "top" || p.key === "bottom") && Number(p.value) === 0)) return true;
  }
  return false;
}

function sizeOf(el, model) {
  let width = null;
  let height = null;
  for (const raw of el.classes) {
    const base = raw.split(":").pop();
    const m = /^(w|h|min-w|min-h|size)-(\d+|px)$/.exec(base);
    if (!m) continue;
    const px = m[2] === "px" ? 1 : Number(m[2]) * 4;
    if (m[1] === "w" || m[1] === "min-w" || m[1] === "size") width = px;
    if (m[1] === "h" || m[1] === "min-h" || m[1] === "size") height = px;
  }
  for (const prop of propsOf(el, model)) {
    if (["width", "minWidth"].includes(prop.key) && Number.isFinite(Number(prop.value))) width = Number(prop.value);
    if (["height", "minHeight"].includes(prop.key) && Number.isFinite(Number(prop.value))) height = Number(prop.value);
  }
  if (width == null && height == null) return null;
  const slop = hitSlop(el);
  return { width: width == null ? null : width + slop.x, height: height == null ? null : height + slop.y };
}

function underTarget(box, el) {
  const limit = 48;
  void el;
  const axes = [box.width, box.height].filter((n) => n != null);
  return axes.length > 0 && axes.every((n) => n < limit);
}

function hitSlop(el) {
  const attr = el.attrs.find((a) => a.name === "hitSlop");
  if (!attr) return { x: 0, y: 0 };
  const n = Number(attr.value);
  if (Number.isFinite(n)) return { x: n * 2, y: n * 2 };
  const num = (key) => Number(new RegExp(`${key}\\s*:\\s*(-?\\d+)`).exec(attr.value)?.[1] ?? 0);
  return { x: num("left") + num("right"), y: num("top") + num("bottom") };
}

function fixedHeight(el, model) {
  if (el.classes.some((c) => /(?:^|:)h-(\d+|\[)/.test(c))) return true;
  return propsOf(el, model).some((p) => p.key === "height" && !p.dynamic && Number.isFinite(Number(p.value)));
}

function holdsText(el) {
  return (el.childTags ?? []).includes("Text") || (el.childTags ?? []).some((t) => /^h[1-6]$|^p$|^span$/.test(t));
}

function iconOnly(el) {
  const text = (el.text || "").trim();
  if (text) return false;
  const kids = el.childTags ?? [];
  return kids.includes("Image") || kids.includes("Icon") || kids.some((k) => /Icon|Chevron|Arrow/.test(k));
}

function named(el) {
  return el.attrs.some((a) => ["accessibilityLabel", "aria-label", "aria-labelledby"].includes(a.name) && String(a.value).trim());
}

function propsOf(el, model) {
  const inline = model.styleObjects.find((o) => o.origin === "inline" && o.group === el.index);
  return [...(inline?.properties ?? []), ...(el.boundStyle ?? [])];
}

function countGreyBorders(model) {
  let n = 0;
  for (const decl of model.declarations) {
    if (decl.property.includes("border") && isLightGrey(decl.value)) n++;
  }
  for (const obj of model.styleObjects) {
    for (const prop of obj.properties) {
      if (/border/i.test(prop.key) && isLightGrey(prop.raw ?? prop.value ?? "")) n++;
    }
  }
  n += model.classes.filter((c) => /^border-(?:gray|slate|neutral|zinc)-/.test(c.base)).length;
  return n;
}

function isLightGrey(value) {
  const text = String(value);
  if (/\b(?:gray|grey|slate)\b/i.test(text)) return true;
  const m = /#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})\b/.exec(text);
  if (!m) return false;
  let hex = m[1];
  if (hex.length === 3) hex = [...hex].map((c) => c + c).join("");
  const channels = [0, 2, 4].map((i) => Number.parseInt(hex.slice(i, i + 2), 16));
  const max = Math.max(...channels);
  const min = Math.min(...channels);
  return max >= 180 && max - min <= 24;
}

function spacingLiterals(model) {
  const out = [];
  for (const obj of model.styleObjects) {
    for (const prop of obj.properties) {
      const key = kebab(prop.key);
      if (!/^(margin|padding|gap)/.test(key)) continue;
      if (Number.isFinite(Number(prop.value))) out.push(Number(prop.value));
    }
  }
  for (const decl of model.declarations) {
    if (!/^(margin|padding|gap)/.test(decl.property)) continue;
    const m = decl.value.match(/-?\d*\.?\d+/);
    if (m) out.push(Number(m[0]));
  }
  return out;
}

function pressScales(model) {
  const scales = [];
  for (const el of model.elements) {
    if (el.tag !== "Pressable" && el.tag !== "Button") continue;
    const cls = el.classes.map((c) => c.split(":").pop()).find((c) => /^scale-\d+$/.test(c));
    if (cls) scales.push(cls);
    const prop = propsOf(el, model).find((p) => p.key === "scale");
    if (prop) scales.push(String(prop.value));
  }
  return scales;
}

function lineOf(source, needle) {
  const at = source.indexOf(needle);
  if (at < 0) return 1;
  return source.slice(0, at).split("\n").length;
}

function hit(ruleId, pos, message, snippet) {
  return { ruleId, line: pos.line, column: pos.column ?? 1, message, snippet };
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
