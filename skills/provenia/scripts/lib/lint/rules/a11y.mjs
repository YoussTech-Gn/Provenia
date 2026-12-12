// Accessibility rules that can be decided from source.

export function run(model) {
  const findings = [];
  const focusVisible = new Set();
  for (const decl of model.declarations) {
    if (decl.selector.includes(":focus-visible")) focusVisible.add(stripPseudo(decl.selector));
  }
  for (const decl of model.declarations) {
    const removed = (decl.property === "outline" && /^(none|0|0px)$/.test(decl.value.trim()))
      || (decl.property === "outline-style" && decl.value.trim() === "none")
      || (decl.property === "outline-width" && /^(0|0px)$/.test(decl.value.trim()));
    if (!removed) continue;
    const base = stripPseudo(decl.selector || "");
    if (focusVisible.has(base)) continue;
    findings.push(hit("a11y-outline-removed", decl, "outline removed without a :focus-visible rule for the same selector", `${decl.selector} { ${decl.property}: ${decl.value} }`));
  }
  for (const el of model.elements) {
    if (el.tag.toLowerCase() === "meta") {
      const name = attr(el, "name");
      const content = attr(el, "content") ?? "";
      if (name === "viewport" && (/user-scalable\s*=\s*(no|0)/i.test(content) || /maximum-scale\s*=\s*1(?:\.0+)?(?:\s|,|$)/i.test(content))) {
        findings.push(hit("a11y-viewport-zoom-blocked", el, "viewport blocks zoom", content));
      }
    }
    const paste = el.attrs.find((a) => a.name.toLowerCase() === "onpaste");
    if (paste && /preventDefault/.test(paste.value)) findings.push(hit("a11y-paste-blocked", paste, "paste is cancelled", paste.value.slice(0, 80)));
    if (el.tag.toLowerCase() === "img" || el.tag === "Image") {
      const alt = attr(el, "alt");
      const label = attr(el, "accessibilityLabel") ?? attr(el, "aria-label");
      if (alt == null && label == null) findings.push(hit("a11y-img-alt-missing", el, `${el.tag} has no alt or accessibilityLabel`, el.tag));
    }
    if (isIconButton(el)) findings.push(hit("a11y-icon-button-name", el, `${el.tag} has no accessible name`, el.tag));
  }
  if (/onPaste\s*=\s*\{[^}]*preventDefault/.test(model.masked) && !findings.some((f) => f.ruleId === "a11y-paste-blocked")) {
    const idx = model.masked.search(/onPaste/);
    const line = model.masked.slice(0, Math.max(0, idx)).split("\n").length;
    findings.push({ ruleId: "a11y-paste-blocked", line, column: 1, message: "paste is cancelled", snippet: "onPaste preventDefault" });
  }
  return findings;
}

function isIconButton(el) {
  const tag = el.tag;
  if (tag !== "button" && tag !== "Pressable") return false;
  if (attr(el, "aria-label") || attr(el, "aria-labelledby") || attr(el, "accessibilityLabel") || attr(el, "title")) return false;
  const text = (el.text || "").trim();
  if (text && !/^(\p{Extended_Pictographic})+$/u.test(text)) return false;
  const kids = el.childTags ?? [];
  return kids.includes("svg") || kids.includes("Image") || kids.includes("Icon") || el.classes.some((c) => /icon/.test(c)) || text === "";
}

function stripPseudo(selector) {
  return selector.replace(/:focus-visible|:focus|:hover|:active/g, "").replace(/\s+/g, " ").trim();
}

function attr(el, name) {
  const found = el.attrs.find((a) => a.name === name);
  if (!found) return null;
  return found.value;
}

function hit(ruleId, pos, message, snippet) {
  return { ruleId, line: pos.line, column: pos.column, message, snippet };
}
