// Motion rules. prefers-reduced-motion is decided across the whole lint set, not one file.

export function run(model) {
  const findings = [];
  for (const decl of model.declarations) {
    if ((decl.property === "transition" || decl.property === "transition-property") && /(^|[\s,])all([\s,]|$)/.test(decl.value)) {
      findings.push(hit("motion-transition-all", decl, "transition: all", decl.value));
    }
    if (decl.keyframe && (decl.keyframe === "from" || decl.keyframe === "0%") && /scale\(\s*0\s*[,)]/.test(decl.value)) {
      findings.push(hit("motion-scale-zero", decl, "scale(0) in a from / 0% keyframe", decl.value));
    }
    const guarded = (decl.at ?? []).some((a) => /hover\s*:\s*hover/.test(a) && /pointer\s*:\s*fine/.test(a));
    if (!guarded && decl.selector.includes(":hover") && /transform|translate|scale|rotate/.test(`${decl.property} ${decl.value}`)) {
      findings.push(hit("motion-hover-unguarded", decl, ":hover transform outside a hover/fine-pointer query", decl.selector));
    }
  }
  for (const item of model.classes) {
    if (item.base === "transition-all") findings.push(hit("motion-transition-all", item, "transition-all", item.raw));
  }
  return findings;
}

export function runProject(models) {
  const animated = models.find((m) => m.animations);
  const reduced = models.some((m) => m.reducedMotion);
  if (!animated || reduced) return [];
  return [{
    ruleId: "motion-reduced-missing",
    line: 1,
    column: 1,
    file: animated.filename,
    message: "animation exists and no prefers-reduced-motion rule was found",
    snippet: "prefers-reduced-motion",
    platform: animated.platform,
  }];
}

function hit(ruleId, pos, message, snippet) {
  return { ruleId, line: pos.line, column: pos.column, message, snippet };
}
