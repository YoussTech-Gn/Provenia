import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { parseArgs, UsageError } from "../lib/args.mjs";
import { resolveBackend, launchBrowser } from "../lib/browser.mjs";
import { evaluate } from "../lib/cdp.mjs";
import { createEnvelope, addCheck, addMeasurement, skipAll, writeEnvelope, exitCodeFor, EXIT } from "../lib/envelope.mjs";
import { sha256 } from "../lib/hash.mjs";
import { serveLocal } from "../lib/render/server.mjs";
import { resolveWidths, stylesheetMedia } from "../lib/render/widths.mjs";
import { validate, loadSchema } from "../lib/schema.mjs";

export const EXTRACT_CHECKS = Object.freeze(["extract-computed-styles"]);

// Plain page function. Distinct computed values only; the cap is per kind.
export function styleProbe() {
  const cap = 24;
  const buckets = { color: [], "font-family": [], "font-size": [], "line-height": [], spacing: [], radius: [] };
  const seen = { color: new Set(), "font-family": new Set(), "font-size": new Set(), "line-height": new Set(), spacing: new Set(), radius: new Set() };
  let truncated = false;
  const take = (kind, value, property) => {
    const key = `${property}\n${JSON.stringify(value)}`;
    if (seen[kind].has(key)) return;
    if (buckets[kind].length >= cap) { truncated = true; return; }
    seen[kind].add(key);
    buckets[kind].push({ value, property });
  };
  const pixels = (text) => {
    const match = /^(-?\d+(?:\.\d+)?)px$/.exec(text ?? "");
    return match ? Number(match[1]) : null;
  };
  const roots = [document.documentElement, document.body].filter(Boolean);
  const rest = document.body ? [...document.body.querySelectorAll("*")].slice(0, 500) : [];
  if (document.body && document.body.querySelectorAll("*").length > 500) truncated = true;
  for (const el of [...roots, ...rest]) {
    const style = getComputedStyle(el);
    if (style.display === "none" || style.visibility === "hidden" || Number(style.opacity) === 0) continue;
    const box = el.getBoundingClientRect();
    if (el !== document.documentElement && el !== document.body && box.width === 0 && box.height === 0) continue;
    if (style.color) take("color", style.color, "color");
    if (style.backgroundColor && style.backgroundColor !== "rgba(0, 0, 0, 0)") take("color", style.backgroundColor, "background-color");
    if (style.fontFamily) take("font-family", style.fontFamily, "font-family");
    const size = pixels(style.fontSize);
    if (size != null) take("font-size", size, "font-size");
    const leading = pixels(style.lineHeight);
    if (leading != null) take("line-height", leading, "line-height");
    else if (style.lineHeight) take("line-height", style.lineHeight, "line-height");
    for (const [property, cssName] of [["marginTop", "margin-top"], ["marginRight", "margin-right"], ["marginBottom", "margin-bottom"], ["marginLeft", "margin-left"], ["paddingTop", "padding-top"], ["paddingRight", "padding-right"], ["paddingBottom", "padding-bottom"], ["paddingLeft", "padding-left"], ["rowGap", "row-gap"], ["columnGap", "column-gap"]]) {
      const value = pixels(style[property]);
      if (value > 0) take("spacing", { property: cssName, pixels: value }, cssName);
    }
    for (const [property, cssName] of [["borderTopLeftRadius", "border-top-left-radius"], ["borderTopRightRadius", "border-top-right-radius"], ["borderBottomRightRadius", "border-bottom-right-radius"], ["borderBottomLeftRadius", "border-bottom-left-radius"]]) {
      const value = pixels(style[property]);
      if (value > 0) take("radius", value, cssName);
      else if (style[property] && style[property] !== "0px") take("radius", style[property], cssName);
    }
  }
  return { buckets, truncated };
}

function unitFor(kind, value) {
  if (kind === "font-size" || kind === "spacing") return "px";
  if ((kind === "radius" || kind === "line-height") && typeof value === "number") return "px";
  if (kind === "line-height") return "keyword";
  return "css";
}

export async function main(argv) {
  const { flags, positionals } = parseArgs(argv, {
    root: { type: "string" }, widths: { type: "string" }, breakpoints: { type: "string", default: "auto" },
    height: { type: "string", default: "900" }, backend: { type: "string", default: "auto" },
  });
  if (positionals.length !== 1) throw new UsageError("extract-url requires one URL, file or directory");
  const height = Number(flags.height);
  if (!Number.isInteger(height) || height < 1 || height > 10000) throw new UsageError("height must be integer CSS pixels in 1–10000");
  resolveWidths(flags.widths ?? [], [], flags.breakpoints);
  const target = positionals[0];
  let remote = null;
  try { const url = new URL(target); if (["http:", "https:"].includes(url.protocol)) remote = url; } catch { /* Local path. */ }
  if (remote && (remote.username || remote.password)) throw new UsageError("extract-url does not follow credentials in a URL");
  if (!remote && /^[a-z]+:\/\//i.test(target)) throw new UsageError("only HTTP(S) URLs or local paths are supported");
  if (!remote && !existsSync(resolve(target))) throw new UsageError(`target does not exist: ${target}`);
  const root = resolve(flags.root ?? process.cwd());
  let config = {};
  const configPath = join(root, ".provenia/config.json");
  if (existsSync(configPath)) {
    try { config = JSON.parse(readFileSync(configPath, "utf8")); } catch { throw new UsageError("invalid .provenia/config.json"); }
    const errors = validate(config, loadSchema("config"));
    if (errors.length) throw new UsageError(`invalid config: ${errors.join("; ")}`);
  }
  const resolution = resolveBackend(flags.backend);
  const env = createEnvelope({
    tool: "extract-url", target, surface: "web", argv, backend: resolution.backend,
    limits: [
      "Computed styles are the browser's used values, not authored tokens.",
      "Cross-origin frames and shadow roots are not inspected.",
      "At most 24 distinct values of each kind are kept at each width.",
      "This command does not register a reference.",
    ],
  });
  const outputPath = writeEnvelope(env, { out: flags.out, root, file: "extract-url.json" });
  const outputDir = dirname(outputPath);
  const emit = () => {
    const errors = validate(env, loadSchema("envelope"));
    if (errors.length) throw new Error(`invalid extract-url envelope: ${errors.join("; ")}`);
    writeEnvelope(env, { out: outputPath, file: "extract-url.json" });
    if (flags.json) process.stdout.write(JSON.stringify(env) + "\n");
    else if (!flags.quiet) process.stdout.write(`extract-url: ${env.measurements.length} measurements; ${outputPath}\n`);
  };
  if (resolution.backend === "none") {
    skipAll(env, EXTRACT_CHECKS, "no-browser");
    emit();
    return EXIT.NO_CAPABILITY;
  }
  let server, browser;
  const cleanup = async () => { try { await browser?.close(); } finally { await server?.close(); } };
  const onSignal = (signal) => { cleanup().finally(() => process.exit(signal === "SIGINT" ? 130 : 143)); };
  const sigint = () => onSignal("SIGINT"), sigterm = () => onSignal("SIGTERM");
  process.once("SIGINT", sigint); process.once("SIGTERM", sigterm);
  try {
    if (!remote) server = await serveLocal(target, flags.root);
    const url = remote?.href ?? server.url;
    browser = await launchBrowser(resolution);
    const { session } = browser;
    await session.send("Page.enable");
    await session.send("Runtime.enable");
    const load = async (location) => {
      const loaded = session.waitFor("Page.loadEventFired");
      try {
        const navigation = await session.send("Page.navigate", { url: location });
        if (navigation.errorText) throw new Error(`navigation failed: ${navigation.errorText}`);
        await loaded;
      } catch (error) { loaded.cancel(); throw error; }
    };
    const navigate = async (location) => {
      await load("about:blank");
      await load(location);
      await evaluate(session, async () => {
        if (document.fonts?.ready) await Promise.race([document.fonts.ready, new Promise((resolve) => setTimeout(resolve, 10000))]);
        await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      });
    };
    await session.send("Emulation.setDeviceMetricsOverride", { width: 1440, height, deviceScaleFactor: 1, mobile: false });
    await navigate(url);
    const html = await evaluate(session, () => document.documentElement.outerHTML);
    const snapshotPath = join(outputDir, "snapshot.html");
    writeFileSync(snapshotPath, html);
    env.run.inputs = [{ path: relative(root, snapshotPath).split("\\").join("/"), sha256: sha256(html) }];
    const media = await evaluate(session, stylesheetMedia);
    if (media.inaccessible.length) env.limits.push(`Breakpoint discovery could not read ${media.inaccessible.length} stylesheet(s).`);
    const { widths, omitted } = resolveWidths(flags.widths ?? config.widths ?? [], media.media, flags.breakpoints);
    if (omitted.length) env.limits.push(`16-width cap omitted breakpoint widths: ${omitted.join(", ")}.`);
    env.run.widths = { initial: widths };
    let truncated = false;
    for (const width of widths) {
      await session.send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile: false });
      await navigate(url);
      const data = await evaluate(session, styleProbe);
      truncated = truncated || data.truncated;
      for (const [kind, items] of Object.entries(data.buckets)) {
        for (const item of items) {
          addMeasurement(env, {
            kind, value: item.value, unit: unitFor(kind, item.value), class: "MEASURED", surface: "web",
            source: { width, property: item.property },
            method: "getComputedStyle on visible elements; duplicate values dropped; at most 24 per kind per width",
          });
        }
      }
    }
    if (truncated) env.limits.push("Style extraction stopped at 500 elements or 24 values of one kind.");
    addCheck(env, { id: "extract-computed-styles", status: "PASS", evidence: { widths, count: env.measurements.length } });
    emit();
    return exitCodeFor(env);
  } catch (error) {
    env.limits.push(`Run interrupted: ${error.message}`);
    for (const id of EXTRACT_CHECKS) if (!env.checks.some((check) => check.id === id)) addCheck(env, { id, status: "SKIPPED", reason: "extract-interrupted", evidence: { detail: error.message } });
    emit();
    throw error;
  } finally {
    process.off("SIGINT", sigint); process.off("SIGTERM", sigterm);
    await cleanup();
  }
}
