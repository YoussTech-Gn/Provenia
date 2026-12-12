// Web adapter (Next.js, HTML/CSS, Tailwind). lint and detect are filled in by the lint and doctor
// work; requiredChecks is the gate contract for brief §6.3 (render checks arrive in 4.1).
export default {
  id: "web",
  surfaces: ["web"],
  detect() { return { score: 0, facts: {} }; },
  lintGlobs() { return ["**/*.{css,scss,less,html,htm,jsx,tsx,js,ts,vue,svelte,astro}"]; },
  lint() { return []; },
  requiredChecks(tier, config = {}) {
    if (tier === "spec-only") return { web: [] };
    const checks = ["lint", "contrast", "render-overflow-x", "render-target-wcag", "render-contrast-text", "render-focus-visible"];
    if (config.rtl) checks.push("render-rtl-sentinel", "render-rtl-ltr-leak", "render-arabic-typography");
    return { web: checks };
  },
};
