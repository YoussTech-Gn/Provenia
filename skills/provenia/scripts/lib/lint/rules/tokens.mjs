// Token rules: hardcoded literals, arbitrary classes, inline styles, unknown vars, parity, nearest colour.
import { arbitraryKind } from "../classnames.mjs";
import { nearestToken } from "../color.mjs";
import { hasArabic } from "../util.mjs";
import { allowed, colorsOf, durationsOf, easingsOf, isColorProp, isTimingProp, lengthAxis, lengthsOf, opticalNudge, remainder } from "../values.mjs";

export function run(model, ctx) {
  if (model.tokenSource) return [];
  const findings = [];
  const allow = ctx.allow;
  for (const decl of model.declarations) {
    if (decl.inline) continue;
    consider(findings, model, ctx, decl.property, decl.value, decl, false, false);
  }
  for (const obj of model.styleObjects) {
    const inline = obj.origin === "inline";
    let visual = false;
    for (const prop of obj.properties) {
      if (prop.dynamic) continue;
      const before = findings.length;
      consider(findings, model, ctx, prop.key, displayValue(prop), prop, true, false);
      if (findings.length > before) visual = true;
    }
    if (inline && visual) {
      findings.push(at("token-inline-style", obj, "inline style sets a visual literal", "inline style"));
    }
  }
  for (const item of model.classes) {
    if (!item.arbitrary) continue;
    const kind = arbitraryKind(item.base);
    if (!kind || kind === "other") continue;
    const axis = kind === "color" ? "color" : "spacing";
    const hit = at("token-tailwind-arbitrary", item, `${item.raw} → theme class`, item.raw, { axis });
    if (axis === "color") attachNearest(hit, item.base, ctx);
    findings.push(hit);
  }
  for (const decl of model.declarations) {
    for (const m of String(decl.value).matchAll(/var\(\s*--([\w-]+)/g)) {
      if (!ctx.tokenNames.has(m[1]) && !ctx.tokenNames.has(`--${m[1]}`)) {
        findings.push(at("token-unknown-var", decl, `var(--${m[1]}) is not defined`, m[1]));
      }
    }
  }
  return findings;
}

function consider(findings, model, ctx, property, value, pos, fromJs, inlineAlready) {
  if (value == null) return;
  const text = String(value).trim();
  if (!text || text.startsWith("var(") && remainder(text).trim() === "") return;
  if (allowed(text, ctx.allow)) return;
  const axis = lengthAxis(property);
  if (isColorProp(property)) {
    for (const color of colorsOf(text)) {
      if (allowed(color, ctx.allow)) continue;
      const hit = at("token-hardcoded-color", pos, `${property}: ${color}`, color, { axis: "color" });
      attachNearest(hit, color, ctx);
      findings.push(hit);
    }
  }
  if (axis && !isColorProp(property)) {
    const lengths = lengthsOf(text, ctx.allow);
    const unitless = fromJs && typeof value === "number" && !allowed(String(value), ctx.allow) ? [String(value)] : [];
    const all = [...lengths, ...unitless];
    for (const length of all) {
      if ((length === "1" || length === "1px") && opticalNudge(model.source, pos.line)) continue;
      findings.push(at("token-hardcoded-length", pos, `${property}: ${length}`, length, { axis }));
    }
  } else if (isColorProp(property)) {
    // A border shorthand can carry a length beside a colour; handled when the property is not colour-only.
  } else if (axis) {
    void axis;
  }
  if (isColorProp(property) && axis) {
    for (const length of lengthsOf(text, ctx.allow)) {
      findings.push(at("token-hardcoded-length", pos, `${property}: ${length}`, length, { axis }));
    }
  }
  if (isTimingProp(property)) {
    for (const d of durationsOf(text)) findings.push(at("token-hardcoded-duration", pos, `${property}: ${d}`, d));
    for (const e of easingsOf(text)) findings.push(at("token-hardcoded-easing", pos, `${property}: ${e}`, e));
    if (fromJs && typeof value === "number" && /duration|delay/i.test(property) && !allowed(String(value), ctx.allow)) {
      findings.push(at("token-hardcoded-duration", pos, `${property}: ${value}`, String(value)));
    }
  }
  void inlineAlready;
  void hasArabic;
}

function displayValue(prop) {
  if (prop.kind === "number") return prop.value;
  if (prop.kind === "string") return prop.value;
  return prop.raw ?? prop.value;
}

function attachNearest(hit, color, ctx) {
  const nearest = nearestToken(color, ctx.tokens);
  if (!nearest) return;
  hit.nearest = nearest;
  hit.note = `nearest ${nearest.name} ΔE ${nearest.deltaE}`;
}

function at(ruleId, pos, message, snippet, extra = {}) {
  return { ruleId, line: pos.line, column: pos.column, message, snippet: snippet ?? message, ...extra };
}

export function runProject(models, ctx) {
  const findings = [];
  const byName = new Map();
  for (const token of ctx.tokens) {
    const key = token.name.replace(/^--/, "").toLowerCase();
    if (!byName.has(key)) byName.set(key, []);
    byName.get(key).push(token);
  }
  for (const [name, group] of byName) {
    const values = new Map();
    for (const token of group) {
      const value = String(token.value).trim().toLowerCase();
      if (!values.has(value)) values.set(value, token);
    }
    if (values.size < 2) continue;
    const files = [...values.values()];
    if (new Set(files.map((t) => t.file)).size < 2) continue;
    const [a, b] = files;
    findings.push({
      ruleId: "token-parity",
      line: 1,
      column: 1,
      file: a.file,
      message: `${name} is ${a.value} in ${a.file} and ${b.value} in ${b.file}`,
      snippet: name,
    });
  }
  for (const model of models) {
    for (const finding of pendingNearest(model)) findings.push(finding);
  }
  return findings;
}

function pendingNearest(model) {
  // token-nearest rows are attached while colour findings are built; the engine copies them.
  return (model._nearest ?? []).map((n) => n);
}

export function nearestFindings(findings) {
  const extra = [];
  for (const f of findings) {
    if (f.ruleId !== "token-hardcoded-color" && !(f.ruleId === "token-tailwind-arbitrary" && f.axis === "color")) continue;
    if (!f.nearest) continue;
    extra.push({
      ruleId: "token-nearest",
      line: f.line,
      column: f.column,
      file: f.file,
      platform: f.platform,
      message: `nearest token ${f.nearest.name} (ΔE ${f.nearest.deltaE})`,
      snippet: f.snippet,
      nearest: f.nearest,
      explicit: true,
      severity: "info",
      certainty: "lead",
    });
  }
  return extra;
}
