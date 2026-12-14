import { readFileSync } from "node:fs";
import { join } from "node:path";
import { addCheck, skipAll } from "../envelope.mjs";
import { sha256 } from "../hash.mjs";
import { decodePng } from "../png.mjs";
import { checks, parseInsets } from "./native-checks.mjs";
import { parseUiTree } from "./uitree.mjs";

const baseline = ["mobile-target-size", "mobile-safe-area", "mobile-overflow-x", "mobile-a11y-name", "mobile-contrast-light"];
const fontScale = ["mobile-font-scale-overflow"];
const dark = ["mobile-contrast-dark", "mobile-dark-applied"];
const rtl = ["mobile-rtl-not-applied", "mobile-rtl-mirror", "mobile-rtl-ink-edge"];

export function nativeConfigs(config) {
  const scales = config.mobile?.fontScales ?? [1, 1.3, 2];
  const modes = [{ id: "baseline", fontScale: 1, night: "no", direction: "ltr", checkIds: baseline }];
  for (const scale of new Set(scales.filter((scale) => scale > 1))) {
    modes.push({ id: "font-" + scale, fontScale: scale, night: "no", direction: "ltr", checkIds: fontScale });
  }
  if (config.mobile?.dark) modes.push({ id: "dark", fontScale: 1, night: "yes", direction: "ltr", checkIds: dark });
  if (config.rtl) modes.push({ id: "rtl", fontScale: 1, night: "no", direction: "rtl", checkIds: rtl });
  return modes;
}

function artifact(folder, ref) {
  if (!ref || !/^[a-z0-9.-]+$/i.test(ref.path) || [".", ".."].includes(ref.path)) throw new Error("artifact-missing");
  let bytes;
  try { bytes = readFileSync(join(folder, ref.path)); } catch { throw new Error("artifact-missing"); }
  if (sha256(bytes) !== ref.sha256) throw new Error("artifact-sha256-mismatch");
  return bytes;
}

function materialize(env, folder, screen) {
  if (!screen || !screen.idle || screen.reason) return { reason: screen?.reason ?? (screen ? "screen-not-idle" : "screen-artifacts-missing") };
  try {
    const tree = artifact(folder, screen.tree), previous = artifact(folder, screen.previousTree);
    if (!tree.equals(previous)) return { reason: "screen-not-idle" };
    const image = decodePng(artifact(folder, screen.screenshot));
    const [width, height] = env.device?.size?.split("x").map(Number) ?? [];
    if (width !== image.width || height !== image.height) return { reason: "screenshot-size-mismatch" };
    const all = parseUiTree(tree.toString("utf8"));
    if (all[0].package !== env.app.package) return { reason: "app-tree-unavailable" };
    const indices = new Map(), nodes = [];
    for (const [index, node] of all.entries()) {
      const parent = indices.get(node.parent) ?? null;
      indices.set(index, node.package === env.app.package ? nodes.length : parent);
      if (node.package === env.app.package) nodes.push({ ...node, parent });
    }
    const insets = screen.insets ? parseInsets(artifact(folder, screen.insets).toString("utf8")) : null;
    return { nodes, image, width, height, density: env.device.density, insets };
  } catch (error) {
    return { reason: ["artifact-missing", "artifact-sha256-mismatch"].includes(error.message) ? error.message : "artifact-unreadable" };
  }
}

export function addNativeChecks(env, folder, config) {
  const required = [...baseline, ...fontScale, ...(config.mobile?.dark ? dark : []), ...(config.rtl ? rtl : [])];
  if (env.captureReason) { skipAll(env, required, env.captureReason); return; }
  const byId = new Map(required.map((id) => [id, []]));
  const base = new Map();
  for (const mode of nativeConfigs(config)) {
    const capture = env.configs.find(({ id }) => id === mode.id);
    for (const { name } of config.mobile?.screens ?? []) {
      const screen = materialize(env, folder, capture?.screens.find((item) => item.name === name));
      if (mode.id === "baseline") base.set(name, screen);
      const original = base.get(name);
      for (const id of mode.checkIds) {
        const requiresBaseline = ["mobile-font-scale-overflow", "mobile-dark-applied", "mobile-rtl-not-applied", "mobile-rtl-mirror"].includes(id);
        const reason = screen.reason ?? (requiresBaseline ? original?.reason : null);
        const result = reason ? { status: "SKIPPED", reason } : checks[id](screen, original);
        byId.get(id).push({ config: mode.id, screen: name, ...result });
      }
    }
  }
  for (const [id, results] of byId) {
    const failed = results.filter(({ status }) => status === "FAIL");
    const skipped = results.find(({ status }) => status === "SKIPPED");
    if (failed.length) addCheck(env, { id, status: "FAIL", blocking: true, evidence: { results } });
    else if (skipped || !results.length) addCheck(env, { id, status: "SKIPPED", reason: skipped?.reason ?? "no-capture-configured", evidence: { results } });
    else addCheck(env, { id, status: "PASS", evidence: { results } });
  }
}
