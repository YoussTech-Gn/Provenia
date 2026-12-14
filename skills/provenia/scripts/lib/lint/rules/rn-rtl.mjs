// React Native direction rules. Swap certainty is applied by the engine from stack.rn.swapInRtl.
import { hasArabic } from "../util.mjs";
import { rnPhysical } from "../values.mjs";

const ICONS = ["chevron-right", "chevron-left", "chevron-forward", "chevron-back", "arrow-left", "arrow-right", "arrow-back", "arrow-forward",
  "ChevronRight", "ChevronLeft", "ChevronForward", "ChevronBack", "ArrowLeft", "ArrowRight"];
const ICON_TAGS = new Set(ICONS.filter((n) => /^[A-Z]/.test(n)));
const ICON_NAMES = new Set(ICONS.filter((n) => /^[a-z]/.test(n)));
const NAME_ATTRS = new Set(["name", "icon", "iconName"]);
// Mirror evidence on the icon or an ancestor. `rtl:` variants never count (NW-05: unreliable on native).
const MIRROR = /scaleX\s*:\s*(-\s*1|[A-Za-z_$][\w$.]*\s*\?)|\bisRTL\b|I18nManager\s*\.\s*isRTL|(?:^|\s)-?scale-x-(?:\[-1\]|\[?-1)/;

export function run(model, ctx) {
  const findings = [];
  const arabic = hasArabic(model.source) || ctx.rtl;
  for (const obj of model.styleObjects) {
    for (const prop of obj.properties) {
      const replacement = rnPhysical(prop.key);
      if (replacement) {
        findings.push(hit("rtl-rn-physical", prop, `${prop.key} → ${replacement}`, String(prop.key)));
      }
      if (prop.key === "textAlign" && /^(["'])?(left|right)\1?$/.test(String(prop.value)) && arabic) {
        findings.push(hit("rtl-rn-text-align-physical", prop, `textAlign ${prop.value}; omit it so auto follows the text`, String(prop.value)));
      }
      if (prop.key === "fontWeight" && obj.properties.some((p) => p.key === "fontFamily" && customFamily(p.value)) && arabic) {
        findings.push(hit("rtl-rn-fontweight-custom-family", prop, "fontWeight combined with a custom fontFamily on Arabic text", String(prop.raw ?? prop.key)));
      }
    }
  }
  const byIndex = new Map(model.elements.map((el) => [el.index, el]));
  const mirrored = (el) => {
    for (let cur = el, guard = 0; cur && guard < 64; cur = byIndex.get(cur.parentIndex), guard++) {
      for (const a of cur.attrs) {
        const value = a.name === "className" || a.name === "class" ? String(a.value).split(/\s+/).filter((c) => !/^(rtl|ltr):/.test(c)).join(" ") : String(a.value);
        if (MIRROR.test(value)) return true;
      }
      if ((cur.boundStyle ?? []).some((p) => p.key === "scaleX" || /scaleX/.test(String(p.raw ?? p.value ?? "")))) return true;
    }
    return false;
  };
  for (const el of model.elements) {
    const named = el.attrs.find((a) => NAME_ATTRS.has(a.name) && a.kind === "string" && ICON_NAMES.has(a.value));
    const name = ICON_TAGS.has(el.tag) ? el.tag : named?.value;
    if (!name || mirrored(el)) continue;
    findings.push({ ruleId: "rtl-rn-directional-icon", line: el.line, column: el.column, message: `${name} is not mirrored with isRTL or scaleX on the icon or a wrapper`, snippet: name });
  }
  const force = /I18nManager\s*\.\s*forceRTL\s*\(/.exec(model.source);
  if (force) {
    const before = model.source.slice(Math.max(0, force.index - 180), force.index);
    if (!/if\s*\(\s*__DEV__\s*\)/.test(before)) {
      findings.push({ ruleId: "rtl-rn-force-in-prod", line: lineOf(model.source, "forceRTL"), column: 1, message: "forceRTL outside if (__DEV__)", snippet: "I18nManager.forceRTL" });
    }
  }
  if (ctx.rtl && /supportsRTL["']?\s*:\s*false|supportsRtl\s*=\s*["']false["']/.test(model.source)) {
    findings.push({ ruleId: "rtl-rn-supports-false", line: lineOf(model.source, "supportsR"), column: 1, message: "RTL support is turned off while the product is RTL", snippet: "supportsRTL: false" });
  }
  if (/useFonts\s*\(/.test(model.source) && !/SplashScreen|fontsLoaded|fontLoaded|if\s*\(\s*!\s*loaded/.test(model.source)) {
    findings.push({ ruleId: "rtl-rn-font-gate", line: lineOf(model.source, "useFonts"), column: 1, message: "useFonts has no splash or loading gate before the first render", snippet: "useFonts" });
  }
  return findings;
}

function customFamily(value) {
  const text = String(value).replace(/["']/g, "");
  return text && !/^(System|sans-serif|serif|monospace)$/i.test(text);
}

function lineOf(source, needle) {
  const at = source.indexOf(needle);
  if (at < 0) return 1;
  return source.slice(0, at).split("\n").length;
}

function hit(ruleId, pos, message, snippet) {
  return { ruleId, line: pos.line, column: pos.column, message, snippet };
}
