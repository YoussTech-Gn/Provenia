// Web RTL properties, Tailwind physical utilities, and Arabic text rules.
import { hasArabic, kebab } from "../util.mjs";
import { cssPhysical } from "../values.mjs";

export function run(model, ctx) {
  const findings = [];
  for (const decl of model.declarations) {
    if (decl.keyframe) continue;
    const mapped = cssPhysical(decl.property);
    if (mapped) {
      findings.push(hit(mapped[0], decl, `${decl.property} → ${mapped[1]}`, `${decl.property}: ${decl.value}`));
    }
    if (decl.property === "text-align" && /^(left|right)$/.test(decl.value.trim())) {
      findings.push(hit("rtl-text-align-physical", decl, `text-align: ${decl.value.trim()} → text-align: ${decl.value.trim() === "left" ? "start" : "end"}`, decl.value));
    }
    if (decl.property === "float" && /^(left|right)$/.test(decl.value.trim())) {
      findings.push(hit("rtl-float-physical", decl, `float: ${decl.value.trim()} → float: inline-${decl.value.trim() === "left" ? "start" : "end"}`, decl.value));
    }
    if (decl.property === "letter-spacing" && hasArabic(model.source) && !/^(0|0px|normal)$/.test(decl.value.trim())) {
      findings.push(hit("rtl-arabic-letter-spacing", decl, "letter-spacing on a file that contains Arabic", decl.value));
    }
    if ((decl.property === "transform" || decl.property === "translate") && /translateX\(\s*-?\d*\.?\d+(px|rem|%)?\s*\)|translate\(\s*-?\d*\.?\d+px/.test(decl.value) && !/translateX\(\s*0/.test(decl.value)) {
      const mirrored = model.declarations.some((d) => /dir\s*=\s*rtl|\[dir/.test(d.selector) && /translate/.test(d.value));
      if (!mirrored) findings.push(hit("rtl-translate-unmirrored", decl, "horizontal translate has no RTL flip", decl.value));
    }
  }
  for (const item of model.classes) {
    if (!item.webPhysical) continue;
    findings.push(hit("rtl-tailwind-physical", item, `${item.base} → ${item.replacement}`, item.raw));
  }
  for (const obj of model.styleObjects) {
    for (const prop of obj.properties) {
      if (prop.dynamic) continue;
      const mapped = cssPhysical(prop.key);
      if (mapped) findings.push(hit(mapped[0], prop, `${kebab(prop.key)} → ${mapped[1]}`, String(prop.key)));
      if (kebab(prop.key) === "text-align" && /^(left|right)$/.test(String(prop.value).replace(/["']/g, ""))) {
        const side = String(prop.value).replace(/["']/g, "");
        findings.push(hit("rtl-text-align-physical", prop, `text-align: ${side} → text-align: ${side === "left" ? "start" : "end"}`, side));
      }
      if (kebab(prop.key) === "letter-spacing" && hasArabic(model.source)) {
        findings.push(hit("rtl-arabic-letter-spacing", prop, "letterSpacing on Arabic text", String(prop.raw)));
      }
      if (String(prop.key) === "translateX" && Number(prop.value) !== 0) {
        findings.push(hit("rtl-translate-unmirrored", prop, "translateX is not paired with an RTL flip", String(prop.raw)));
      }
    }
  }
  for (const el of model.elements) {
    if (el.tag.toLowerCase() !== "html") continue;
    const lang = el.attrs.find((a) => a.name === "lang")?.value ?? "";
    const dir = (el.attrs.find((a) => a.name === "dir")?.value ?? "").toLowerCase();
    if (/^(ar|fa|he|ur)(-|$)/i.test(lang) && dir !== "rtl") {
      findings.push(hit("rtl-missing-dir", el, `<html lang="${lang}"> needs dir="rtl"`, lang));
    }
  }
  for (const node of model.texts) {
    const text = node.text ?? "";
    if (/(?:^|[^\u0600-\u06FF])(?:بال|لل|وال|ال)[\u0640\s]+[A-Za-z]/.test(text)) {
      findings.push(hit("rtl-arabic-article-latin", node, "Arabic article directly before a Latin word", text.trim().slice(0, 80)));
    }
    if (/[0-9]/.test(text) && /[\u0660-\u0669\u06F0-\u06F9]/.test(text)) {
      findings.push(hit("rtl-mixed-digits", node, "Western and Arabic-Indic digits in one text node", text.trim().slice(0, 80)));
    }
    if (text.includes("\u0640")) findings.push(hit("rtl-tatweel", node, "tatweel stretches Arabic text", text.trim().slice(0, 80)));
    if (/[\u0600-\u06FF][?,;]|[?,;][\u0600-\u06FF]/.test(text)) {
      findings.push(hit("rtl-latin-punct", node, "Latin punctuation next to Arabic; use ، ؛ ؟", text.trim().slice(0, 80)));
    }
    if (!node.isolated && hasArabic(text) && bidiRisk(text)) {
      findings.push(hit("rtl-bidi-unisolated", node, "mixed-direction run is not isolated", text.trim().slice(0, 80)));
    }
  }
  void ctx;
  return findings;
}

function bidiRisk(text) {
  return /[\u0600-\u06FF]/.test(text) && /[A-Za-z0-9]/.test(text) && /[?,.;:!?،؛؟]/.test(text);
}

function hit(ruleId, pos, message, snippet) {
  return { ruleId, line: pos.line, column: pos.column, message, snippet };
}
