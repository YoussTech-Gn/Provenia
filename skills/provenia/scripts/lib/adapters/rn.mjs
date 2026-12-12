// React Native / Expo / NativeWind adapter. Native render (render --target android) arrives in 4.1;
// until then the required native checks below cannot exist, so the gate keeps native surfaces at
// UNVERIFIED_DRAFT (G16) unless the user records a scope decision (G15).
import { lintAdapterFile } from "../lint/engine.mjs";

export default {
  id: "rn",
  surfaces: ["rn-web", "android", "ios"],
  detect() { return { score: 0, facts: {} }; },
  lintGlobs(config = {}) { return config.mobile?.sourceGlobs ?? ["app/**", "src/**", "components/**"]; },
  lint(file, source, ctx) { return lintAdapterFile(file, source, { ...ctx, platform: "rn" }); },
  requiredChecks(tier, config = {}) {
    const platforms = config.mobile?.platforms ?? ["android", "ios"];
    const out = {};
    for (const p of platforms) {
      if (tier === "spec-only") { out[p] = []; continue; }
      const checks = ["lint", "mobile-target-size", "mobile-safe-area", "mobile-overflow-x", "mobile-a11y-name", "mobile-font-scale-overflow", "mobile-contrast-light"];
      if (config.mobile?.dark) checks.push("mobile-contrast-dark", "mobile-dark-applied");
      if (config.rtl) checks.push("mobile-rtl-not-applied", "mobile-rtl-mirror", "mobile-rtl-ink-edge");
      out[p] = checks;
    }
    return out;
  },
};
