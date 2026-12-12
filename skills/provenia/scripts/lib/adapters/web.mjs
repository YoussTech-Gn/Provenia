// Web adapter (Next.js, HTML/CSS, Tailwind). detect is filled in by doctor; lint runs the shared engine.
import { lintAdapterFile } from "../lint/engine.mjs";

export default {
  id: "web",
  surfaces: ["web"],
  detect() { return { score: 0, facts: {} }; },
  lintGlobs() { return ["**/*.{css,scss,less,html,htm,jsx,tsx,js,ts,vue,svelte,astro}"]; },
  lint(file, source, ctx) { return lintAdapterFile(file, source, { ...ctx, platform: "web" }); },
  requiredChecks(tier, config = {}) {
    if (tier === "spec-only") return { web: [] };
    const checks = ["lint", "contrast", "render-overflow-x", "render-target-wcag", "render-contrast-text", "render-focus-visible"];
    if (config.rtl) checks.push("render-rtl-sentinel", "render-rtl-ltr-leak", "render-arabic-typography");
    return { web: checks };
  },
};
