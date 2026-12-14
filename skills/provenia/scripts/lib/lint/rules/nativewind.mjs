// NativeWind class rules. Fact downgrades and the swap table are applied by the engine.

export function run(model, ctx) {
  const findings = [];
  const major = ctx.stack?.styling?.major ?? null;
  const newArch = ctx.stack?.expo?.newArchEnabled ?? null;
  const arabic = /[\u0600-\u06FF]/.test(model.source) || ctx.rtl;
  const groups = new Map();
  for (const item of model.classes) {
    if (!groups.has(item.group)) groups.set(item.group, []);
    groups.get(item.group).push(item);
  }
  for (const item of model.classes) {
    if (item.nwPhysical) findings.push(hit("nw-physical-class", item, `${item.base} → ${item.replacement}`, item.raw));
    if (item.base === "text-start" || item.base === "text-end") {
      findings.push(hit("nw-text-start-unsupported", item, `${item.base} is dropped on native; remove it or use self-start / items-start`, item.raw));
    }
    if (arabic && (item.base === "text-left" || item.base === "text-right")) {
      findings.push(hit("nw-text-align-physical", item, `${item.base}: textAlign is forced to the ${item.base.slice(5)} and ignores the text direction; omit it so auto follows the text`, item.raw));
    }
    if (item.variants.includes("rtl") || item.variants.includes("ltr")) {
      findings.push(hit("nw-rtl-variant-native", item, `${item.variants.includes("rtl") ? "rtl:" : "ltr:"} is unreliable on native`, item.raw));
    }
    if (item.insetStartEnd && (newArch === false || newArch == null)) {
      findings.push(hit("nw-start-end-inset-newarch", item, `${item.base} needs the New Architecture`, item.raw));
    }
    if (item.borderInline && major !== 5) {
      findings.push(hit("nw-border-inline-physical-v4", item, `${item.base} maps to a physical side on NativeWind 4`, item.raw));
    }
    if (item.rejected) findings.push(hit("nw-native-rejected-utility", item, `${item.base} is rejected on native`, item.raw));
    if (item.darkPair && ctx.darkTokens) {
      const mates = groups.get(item.group) ?? [];
      const paired = mates.some((m) => m.variants.includes("dark") && (m.palette || m.base.startsWith("bg-") || m.base.startsWith("text-")));
      if (!paired) findings.push(hit("nw-color-no-dark-pair", item, `${item.base} has no dark: partner`, item.raw));
    }
  }
  return findings;
}

export function runProject(models, ctx) {
  const detail = ctx.stack?.styling?.configMismatch;
  if (!detail) return [];
  const file = models[0]?.filename ?? "babel.config.js";
  return [{
    ruleId: "nw-config-mismatch",
    line: 1,
    column: 1,
    file,
    platform: "rn",
    message: detail,
    snippet: detail,
  }];
}

function hit(ruleId, pos, message, snippet) {
  return { ruleId, line: pos.line, column: pos.column, message, snippet };
}
