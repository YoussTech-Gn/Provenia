#!/usr/bin/env node
// Generates the gate fixture projects. These are SYNTHETIC: the envelopes below were written by
// this script to exercise the gate, not produced by running Provenia on a real product.
// Usage: node tests/fixtures/projects/make-projects.mjs [outDir]   (default: this folder)
import { mkdirSync, writeFileSync, rmSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { sha256 } from "../../../skills/provenia/scripts/lib/hash.mjs";
import { sourceHash } from "../../../skills/provenia/scripts/lib/project.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const AT = "2026-12-12T00:00:00Z";

function write(root, rel, data) {
  const p = join(root, rel);
  mkdirSync(dirname(p), { recursive: true });
  writeFileSync(p, typeof data === "string" ? data : JSON.stringify(data, null, 2) + "\n");
}
const envelope = (tool, surface, { inputs = [], checks = [], measurements = [], extra = {}, id = "20261212-000000-aaaaaa" } = {}) => ({
  schema_version: "1.0", tool: `provenia ${tool}`, version: "4.0.0", generatedAt: AT, target: null, surface,
  limits: ["Synthetic fixture envelope."], run: { id, argv: [tool], backend: null, node: "22.0.0", inputs }, checks, measurements, ...extra,
});
const pass = (id, surface) => ({ id, status: "PASS", blocking: false, certainty: "certain", evidence: {}, ...(surface ? { surface } : {}) });

const TOKENS = "/* synthetic token file */\n:root { --color-accent: #1F6F5C; --space-md: 16px; }\n";
const REF = "synthetic reference bytes\n";
const APP = "export default function Home() { return null; }\n";

function webProject(root, { tier = "lite", renderStatus = "PASS", blockers = [], mobile = null, surfaces = ["web"], extraEnvelopes = [] } = {}) {
  write(root, "src/tokens.css", TOKENS);
  write(root, "refs/R1.txt", REF);
  const inputs = [{ path: "src/tokens.css", sha256: sha256(TOKENS) }];
  const refInput = [{ path: "refs/R1.txt", sha256: sha256(REF) }];
  const config = { schema_version: "1.0", tier, locales: ["en"], rtl: false, surfaces, tokens: { files: ["src/tokens.css"] } };
  if (mobile) config.mobile = mobile;
  write(root, ".provenia/config.json", config);
  write(root, ".provenia/refs.json", { refs: [{ id: "R1", path: "refs/R1.txt", sha256: sha256(REF), added: "2026-12-12" }] });
  write(root, ".provenia/proof.json", {
    schema_version: "1.0", tier,
    sources: [{ id: "R1", kind: "reference" }, { id: "B1", kind: "brief" }],
    entries: [
      { id: "color.accent", value: "#1F6F5C", unit: "hex", class: "MEASURED", source: "R1", measurementRef: "runs/m1/measure-R1.json#m-0001", parents: [], rule: null, rationale: null, usedBy: ["src/tokens.css:2"], checks: [] },
      { id: "space.md", value: 16, unit: "px", class: "DESIGNED", source: "B1", rationale: "Base spacing step chosen from the brief's density request", usedBy: ["src/tokens.css:2"] },
    ],
    rtlComponents: [], waivers: [], blockers,
  });
  write(root, ".provenia/runs/m1/measure-R1.json", envelope("measure-image", "none", { inputs: refInput, measurements: [{ id: "m-0001", kind: "color", value: "#1F6F5C", unit: "hex", class: "MEASURED", method: "synthetic" }] }));
  write(root, ".provenia/runs/l1/lint.json", envelope("lint", "none", { inputs, checks: [pass("token-hardcoded-color")], extra: { inventory: { tokens: ["color.accent", "space.md"] } } }));
  write(root, ".provenia/runs/c1/contrast.json", envelope("contrast", "none", { inputs, checks: [pass("contrast")] }));
  if (surfaces.includes("web")) {
    const checks = ["render-overflow-x", "render-target-wcag", "render-contrast-text", "render-focus-visible"].map((id) =>
      renderStatus === "PASS" ? pass(id) : { id, status: "SKIPPED", blocking: false, certainty: "certain", reason: "no-browser", evidence: {} });
    write(root, ".provenia/runs/r1/render.json", envelope("render", "web", { inputs, checks }));
  }
  for (const [rel, env] of extraEnvelopes) write(root, rel, typeof env === "function" ? env(root) : env);
}

function nativeEnvelope(platform, hash) {
  return envelope("render", platform, {
    inputs: [{ path: "app/index.tsx", sha256: sha256(APP) }],
    checks: ["mobile-target-size", "mobile-safe-area", "mobile-overflow-x", "mobile-a11y-name", "mobile-font-scale-overflow", "mobile-contrast-light"].map((id) => pass(id)),
    extra: {
      controller: "adb",
      device: { kind: "emulator", serial: "emulator-5554", model: "synthetic", apiLevel: 35, fingerprint: "synthetic/fixture", capabilities: { screenshot: true, tree: true } },
      app: { package: "com.example.fixture", sourceHash: hash },
      configs: [{ id: "B", screens: [{ name: "home", idle: true }] }],
      restore: { ok: true },
    },
  });
}

// P0-1: an older FAIL and a newer PASS from the same producer; the newer run supersedes the older.
const contrastRun = (status, at, id, scope) => envelope("contrast", "none", { id, checks: [{ id: "contrast", status, blocking: status === "FAIL", certainty: "certain", evidence: {} }],
  extra: { generatedAt: at, ...(scope ? { run: { id, argv: ["contrast", "--scope", scope], backend: null, node: "22.0.0", inputs: [], scope } } : {}) } });
export { envelope, contrastRun };

export function makeProjects(out = here) {
  const mk = (name, fn) => { const root = join(out, name); rmSync(root, { recursive: true, force: true }); fn(root); return root; };
  mk("verified", (r) => webProject(r));
  mk("unverified", (r) => webProject(r, { renderStatus: "SKIPPED" }));
  mk("spec-only", (r) => webProject(r, { tier: "spec-only" }));
  mk("blocked", (r) => webProject(r, { blockers: ["Brand colours were not supplied."] }));
  const mobile = (platforms, extra = {}) => ({ styling: "nativewind", platforms, detectedPlatforms: ["android", "ios"], package: "com.example.fixture", sourceGlobs: ["app/**"], screens: [{ name: "home", deeplink: "fixture://home" }], ...extra });
  const userOut = { scopeDecisions: [{ platform: "ios", decidedBy: "user", reason: "No Mac or simulator is available until next quarter.", date: "2026-12-12" }] };
  const agentOut = { scopeDecisions: [{ platform: "ios", decidedBy: "agent", reason: "iOS cannot be tested on this machine right now.", date: "2026-12-12" }] };
  const withApp = (r) => write(r, "app/index.tsx", APP);
  const native = (platform, stale = false) => [`.provenia/native/n1/render-${platform}.json`, (r) => nativeEnvelope(platform, stale ? "sha256:old" : sourceHash(r, ["app/**"]))];
  mk("mobile-verified", (r) => { withApp(r); webProject(r, { surfaces: ["web", "android"], mobile: mobile(["android"], { detectedPlatforms: ["android"] }), extraEnvelopes: [native("android")] }); });
  mk("mobile-rnweb-only", (r) => { withApp(r); webProject(r, { surfaces: ["web", "android"], mobile: mobile(["android"], userOut), extraEnvelopes: [[".provenia/runs/w1/render-rnweb.json", envelope("render", "rn-web", { checks: [pass("render-overflow-x")] })]] }); });
  mk("mobile-stale", (r) => { withApp(r); webProject(r, { surfaces: ["web", "android"], mobile: mobile(["android"], userOut), extraEnvelopes: [native("android", true)] }); });
  mk("mobile-scope-narrowed", (r) => { withApp(r); webProject(r, { surfaces: ["web", "android"], mobile: mobile(["android"], agentOut), extraEnvelopes: [native("android")] }); });
  mk("superseded", (r) => webProject(r, { extraEnvelopes: [
    [".provenia/runs/c2/contrast.json", contrastRun("FAIL", "2026-12-12T01:00:00Z", "20261212-010000-bbbbbb")],
    [".provenia/runs/c3/contrast.json", contrastRun("PASS", "2026-12-12T02:00:00Z", "20261212-020000-cccccc")],
  ] }));
  mk("mobile-ios-out-of-scope", (r) => { withApp(r); webProject(r, { surfaces: ["web", "android"], mobile: mobile(["android"], userOut), extraEnvelopes: [native("android")] }); });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) { makeProjects(process.argv[2] ?? here); console.log("ok"); }
