import { existsSync, readFileSync, mkdirSync, writeFileSync, statSync } from "node:fs";
import { resolve, dirname, join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { parseArgs, UsageError } from "../lib/args.mjs";
import { fontOffenders } from "../lib/render/font-aliases.mjs";
import { createEnvelope, addCheck, addMeasurement, skipAll, writeEnvelope, exitCodeFor, EXIT } from "../lib/envelope.mjs";
import { renderAndroid } from "../lib/render/android.mjs";
import { sha256 } from "../lib/hash.mjs";
import { decodePng } from "../lib/png.mjs";
import { validate, loadSchema } from "../lib/schema.mjs";
import { resolveBackend, launchBrowser } from "../lib/browser.mjs";
import { evaluate } from "../lib/cdp.mjs";
import { serveLocal } from "../lib/render/server.mjs";
import { CLONE_CHECK, loadCompareReference, referenceCloneCheck } from "../lib/render/clone.mjs";
import { resolveWidths, stylesheetMedia } from "../lib/render/widths.mjs";
import { layoutProbe, mirrorBoxes, compareMirror, focusSnapshot } from "../lib/render/probes.mjs";

export const CHECKS = Object.freeze(["render-overflow-x", "render-clipped-text", "render-target-wcag", "render-target-provenia", "render-overlap", "render-contrast-text", "render-focus-visible", "render-focus-obscured", "render-font-fallback", "render-font-load-failed", "render-console-errors", "render-broken-images", "render-reduced-motion"]);
export const RTL_CHECKS = Object.freeze(["render-rtl-sentinel", "render-rtl-ltr-leak", "render-arabic-typography", "render-rtl-mirror"]);
export const FREEZE = "*,*::before,*::after{animation:none!important;transition:none!important;scroll-behavior:auto!important;caret-color:transparent!important}";

// Registered before navigation so application boot code sees these values too.
export function deterministicBootstrap() {
  Math.random = () => 0.5;
  const OriginalDate = Date;
  const instant = OriginalDate.parse("2026-01-15T10:00:00Z");
  function FixedDate(...args) {
    if (!new.target) return new OriginalDate(instant).toString();
    return Reflect.construct(OriginalDate, args.length ? args : [instant], new.target);
  }
  Object.setPrototypeOf(FixedDate, OriginalDate);
  FixedDate.prototype = OriginalDate.prototype;
  FixedDate.now = () => instant;
  globalThis.Date = FixedDate;
}

async function settle(session) {
  await evaluate(session, async () => {
    await Promise.race([document.fonts.ready, new Promise((_, reject) => setTimeout(() => reject(new Error("font readiness timed out")), 10000))]);
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  });
}

async function freeze(session) {
  await evaluate(session, (css) => {
    let el = document.getElementById("__provenia_freeze");
    if (!el) { el = document.createElement("style"); el.id = "__provenia_freeze"; document.head.append(el); }
    el.textContent = css;
    scrollTo(0, 0);
  }, FREEZE);
  await settle(session);
}

async function fontChecks(session, nodes, env, context) {
  if (!nodes.length) {
    addCheck(env, { id: "render-font-fallback", status: "NOT_APPLICABLE", reason: "no-visible-text", evidence: context }); return;
  }
  let root;
  try {
    root = (await session.send("DOM.getDocument", { depth: 0 })).root;
    await session.send("CSS.enable");
  } catch (error) {
    addCheck(env, { id: "render-font-fallback", status: "SKIPPED", reason: "platform-fonts-unavailable", evidence: { ...context, detail: error.message } }); return;
  }
  for (const node of nodes) {
    const evidence = { ...context, selector: node.selector, declared: node.family };
    try {
      const { nodeIds } = await session.send("DOM.querySelectorAll", { nodeId: root.nodeId, selector: node.selector });
      if (!nodeIds.length) throw new Error("text element changed before font inspection");
      const { fonts } = await session.send("CSS.getPlatformFontsForNode", { nodeId: nodeIds[0] });
      const declared = node.family.split(",").map((s) => s.trim().replace(/^["']|["']$/g, "").toLowerCase());
      const named = declared.filter((s) => !["serif", "sans-serif", "monospace", "system-ui", "cursive", "fantasy", "ui-serif", "ui-sans-serif", "ui-monospace", "emoji", "math", "fangsong"].includes(s));
      evidence.fonts = fonts;
      if (!named.length || !fonts.some((font) => font.glyphCount > 0)) {
        addCheck(env, { id: "render-font-fallback", status: "SKIPPED", reason: !named.length ? "generic-font-family" : "no-rendered-glyphs", evidence }); continue;
      }
      if (node.authorFont === false) {
        addCheck(env, { id: "render-font-fallback", status: "SKIPPED", reason: "no-author-font", evidence }); continue;
      }
      const offenders = fontOffenders(declared, fonts);
      const certainty = node.arabic && node.mixed ? "lead" : "certain";
      addCheck(env, { id: "render-font-fallback", status: offenders.length ? "FAIL" : "PASS", blocking: certainty === "certain", certainty, evidence: { ...evidence, offenders } });
    } catch (error) {
      addCheck(env, { id: "render-font-fallback", status: "SKIPPED", reason: "platform-fonts-unavailable", evidence: { ...evidence, detail: error.message } });
    }
  }
}

async function focusChecks(session, count, env, context) {
  const seen = new Set();
  const invisible = [], obscured = [];
  let walked = 0;
  await evaluate(session, () => { document.activeElement?.blur(); scrollTo(0, 0); });
  for (let i = 0; i < count; i++) {
    await session.send("Input.dispatchKeyEvent", { type: "keyDown", key: "Tab", code: "Tab", windowsVirtualKeyCode: 9 });
    await session.send("Input.dispatchKeyEvent", { type: "keyUp", key: "Tab", code: "Tab", windowsVirtualKeyCode: 9 });
    const snapshot = await evaluate(session, focusSnapshot);
    if (!snapshot) break;
    const identity = snapshot.selector;
    if (seen.has(identity)) break;
    seen.add(identity); walked++;
    if (JSON.stringify(snapshot.focused) === JSON.stringify(snapshot.blurred)) invisible.push(snapshot);
    if (snapshot.obscured) obscured.push(snapshot);
  }
  for (const [id, offenders] of [["render-focus-visible", invisible], ["render-focus-obscured", obscured]]) {
    addCheck(env, { id, status: count === 0 ? "SKIPPED" : walked ? offenders.length ? "FAIL" : "PASS" : "NOT_APPLICABLE", ...(count === 0 ? { reason: "focus-walk-disabled" } : !walked ? { reason: "no-focusable-elements" } : {}), blocking: true, evidence: { ...context, walked, offenders } });
  }
}

async function motionCheck(session, env, context) {
  await evaluate(session, () => {
    document.activeElement?.blur(); scrollTo(0, 0);
    document.getElementById("__provenia_freeze")?.remove();
  });
  await settle(session);
  await evaluate(session, () => {
    globalThis.__proveniaMotion = document.getAnimations().filter((a) => a.playState === "running" && a.effect?.target).map((animation) => ({ animation, before: getComputedStyle(animation.effect.target).transform }));
  });
  await delay(1000);
  const offenders = await evaluate(session, () => {
    const changed = globalThis.__proveniaMotion.flatMap(({ animation, before }) => {
      const target = animation.effect.target;
      if (!target?.isConnected) return [];
      const after = getComputedStyle(target).transform;
      return before !== after ? [{ tag: target.tagName.toLowerCase(), id: target.id, before, after }] : [];
    });
    delete globalThis.__proveniaMotion;
    return changed;
  });
  addCheck(env, { id: "render-reduced-motion", status: offenders.length ? "FAIL" : "PASS", certainty: "lead", evidence: { ...context, sampleIntervalMs: 1000, offenders } });
  await freeze(session);
}

export async function main(argv) {
  const { flags, positionals } = parseArgs(argv, {
    target: { type: "string", default: "web" }, root: { type: "string" }, widths: { type: "string" }, serial: { type: "string" },
    breakpoints: { type: "string", default: "auto" }, height: { type: "string", default: "900" },
    rtl: { type: "string", default: "auto" },     state: { type: "string", multiple: true },
    "focus-walk": { type: "string", default: "30" }, deterministic: { type: "boolean", default: false },
    backend: { type: "string", default: "auto" }, "compare-ref": { type: "string" },
  });
  if (flags["compare-ref"] !== undefined && !["web", "rn-web"].includes(flags.target)) throw new UsageError("--compare-ref applies to web and rn-web renders");
  if (flags.target === "ios") throw new UsageError("render --target ios needs macOS + simctl; record a scope decision");
  if (flags.target === "android") return renderAndroid(argv, flags, positionals);
  if (!["web", "rn-web"].includes(flags.target)) throw new UsageError("render target must be web, rn-web, android or ios");
  if (flags.serial !== undefined) throw new UsageError("--serial requires --target android");
  if (positionals.length !== 1) throw new UsageError("render requires one URL, file or directory");
  if (!["auto", "on", "off"].includes(flags.rtl)) throw new UsageError("rtl must be auto, on or off");
  const height = Number(flags.height), focusWalk = Number(flags["focus-walk"]);
  if (!Number.isInteger(height) || height < 1 || height > 10000) throw new UsageError("height must be integer CSS pixels in 1–10000");
  if (!Number.isInteger(focusWalk) || focusWalk < 0 || focusWalk > 1000) throw new UsageError("focus-walk must be an integer in 0–1000");
  resolveWidths(flags.widths ?? [], [], flags.breakpoints);
  const target = positionals[0];
  let remote = null;
  try { const url = new URL(target); if (["http:", "https:"].includes(url.protocol)) remote = url; } catch { /* Local path. */ }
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
  const states = [{ name: "initial", suffix: "" }];
  for (const value of flags.state ?? []) {
    const match = /^([A-Za-z0-9_-]+)=([?#].*)$/.exec(value);
    if (!match || states.some((s) => s.name === match[1])) throw new UsageError("state must be a unique name=<query-or-hash>, starting with ? or #");
    states.push({ name: match[1], suffix: match[2] });
  }
  const compare = flags["compare-ref"] === undefined ? null : loadCompareReference(root, flags["compare-ref"]);
  const resolution = resolveBackend(flags.backend);
  const nativeLimit = "Web rendering of the same code; native checks NOT_TESTED";
  const env = createEnvelope({ tool: "render", target, surface: flags.target, argv, backend: resolution.backend,
    inputs: !remote && statSync(resolve(target)).isFile() ? [resolve(target)] : [],
    limits: ["No screen reader was run.", "Only the initial state of each requested route or state was rendered.", "Cross-origin frames and shadow roots are not inspected.", "A one-second transform sample is a reduced-motion lead, not a motion certification.",
      ...(flags.target === "rn-web" ? [nativeLimit] : [])] });
  const outputPath = writeEnvelope(env, { out: flags.out, root, file: "render.json" });
  const outputDir = dirname(outputPath);
  const emit = () => {
    if (env.surface === "rn-web") {
      env.limits = env.limits.map((limit) => limit === nativeLimit ? limit : limit + " " + nativeLimit);
    }
    const errors = validate(env, loadSchema("envelope"));
    if (errors.length) throw new Error(`invalid render envelope: ${errors.join("; ")}`);
    writeEnvelope(env, { out: outputPath, file: "render.json" });
    if (flags.json) process.stdout.write(JSON.stringify(env) + "\n");
    else if (!flags.quiet) process.stdout.write(`render: ${env.checks.filter((c) => c.status === "FAIL").length} failed; ${outputPath}\n`);
  };
  const rtlConfigured = flags.rtl === "on" || (flags.rtl === "auto" && config.rtl);
  if (resolution.backend === "none") {
    skipAll(env, [...CHECKS, ...RTL_CHECKS, ...(compare ? [CLONE_CHECK] : [])], "no-browser"); emit(); return EXIT.NO_CAPABILITY;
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
    const consoleErrors = [];
    session.on("Runtime.consoleAPICalled", (event) => {
      if (event.type === "error") consoleErrors.push({ type: "console.error", text: event.args.map((a) => a.value ?? a.description ?? a.type).join(" ") });
    });
    session.on("Runtime.exceptionThrown", (event) => { consoleErrors.push({ type: "exception", text: event.exceptionDetails.exception?.description ?? event.exceptionDetails.text }); });
    await session.send("Page.enable");
    await session.send("Runtime.enable");
    if (flags.deterministic) await session.send("Page.addScriptToEvaluateOnNewDocument", { source: `(${deterministicBootstrap.toString()})();` });
    await session.send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: "reduce" }] });
    const load = async (location) => {
      const loaded = session.waitFor("Page.loadEventFired");
      try {
        const navigation = await session.send("Page.navigate", { url: location });
        if (navigation.errorText) throw new Error(`navigation failed: ${navigation.errorText}`);
        if (navigation.isDownload) throw new Error("target navigated to a download");
        await loaded;
      } catch (error) { loaded.cancel(); throw error; }
    };
    const navigate = async (location) => {
      // A hash-only navigation emits no load event. Start a fresh document for
      // every sample, including named hash states, before awaiting the target.
      await load("about:blank");
      await load(location);
      await freeze(session);
    };
    let compared = false;
    for (const state of states) {
      const stateUrl = new URL(url);
      if (state.suffix.startsWith("?")) { const [search, hash] = state.suffix.split("#"); stateUrl.search = search; stateUrl.hash = hash ?? ""; }
      if (state.suffix.startsWith("#")) stateUrl.hash = state.suffix;
      await session.send("Emulation.setDeviceMetricsOverride", { width: 1440, height, deviceScaleFactor: 1, mobile: false });
      await navigate(stateUrl.href);
      const media = await evaluate(session, stylesheetMedia);
      if (media.inaccessible.length) env.limits.push(`Breakpoint discovery could not read ${media.inaccessible.length} stylesheet(s) in state ${state.name}.`);
      const { widths, omitted } = resolveWidths(flags.widths ?? config.widths ?? [], media.media, flags.breakpoints);
      if (omitted.length) env.limits.push(`16-width cap omitted breakpoint widths: ${omitted.join(", ")}.`);
      env.run.widths ??= {}; env.run.widths[state.name] = widths;
      for (const width of widths) {
        consoleErrors.length = 0;
        await session.send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile: false });
        // New document for each width: responsive boot code and focus state cannot leak.
        await navigate(stateUrl.href);
        const rtl = rtlConfigured || (flags.rtl === "auto" && await evaluate(session, () => getComputedStyle(document.documentElement).direction === "rtl"));
        const context = { width, height, state: state.name };
        const data = await evaluate(session, layoutProbe, { rtl, arabic: config.arabic });
        for (const check of data.checks) addCheck(env, { ...check, evidence: { ...context, ...check.evidence } });
        await fontChecks(session, data.fontNodes, env, context);
        const shotsDir = state.name === "initial" ? join(outputDir, "shots") : join(outputDir, "shots", state.name);
        mkdirSync(shotsDir, { recursive: true });
        for (const full of [false, true]) {
          const dimensions = full ? await evaluate(session, () => ({ width: Math.max(document.documentElement.scrollWidth, innerWidth), height: Math.max(document.documentElement.scrollHeight, document.body?.scrollHeight ?? 0, innerHeight) })) : null;
          const { data: png } = await session.send("Page.captureScreenshot", { format: "png", captureBeyondViewport: full, ...(full ? { clip: { x: 0, y: 0, ...dimensions, scale: 1 } } : {}) });
          const bytes = Buffer.from(png, "base64");
          const name = `${width}${full ? "-full" : ""}.png`;
          writeFileSync(join(shotsDir, name), bytes);
          addMeasurement(env, { kind: "screenshot", value: { path: `shots/${state.name === "initial" ? "" : `${state.name}/`}${name}`, sha256: sha256(bytes), width: dimensions?.width ?? width, height: dimensions?.height ?? height, viewportWidth: width, fullPage: full, state: state.name }, unit: "png", class: "MEASURED", method: "Chromium Page.captureScreenshot, device scale factor 1" });
          if (compare && state.name === "initial" && !full && width === compare.width) {
            addCheck(env, referenceCloneCheck(compare.image, decodePng(bytes), { refId: compare.id, width }));
            compared = true;
          }
        }
        await focusChecks(session, focusWalk, env, context);
        if (rtl) {
          const baseline = await evaluate(session, mirrorBoxes);
          const original = await evaluate(session, () => document.documentElement.getAttribute("dir"));
          let flipped;
          try {
            await evaluate(session, (direction) => { document.documentElement.dir = direction; }, baseline.direction === "rtl" ? "ltr" : "rtl");
            await settle(session);
            flipped = await evaluate(session, mirrorBoxes);
          } finally {
            await evaluate(session, (dir) => { if (dir === null) document.documentElement.removeAttribute("dir"); else document.documentElement.setAttribute("dir", dir); }, original);
            await settle(session);
          }
          const offenders = compareMirror({ baseline, flipped, width });
          addCheck(env, { id: "render-rtl-mirror", status: offenders.length ? "FAIL" : "PASS", certainty: "lead", evidence: { ...context, matched: baseline.boxes.filter((box) => flipped.boxes.some((other) => box.path === other.path)).length, offenders } });
        } else for (const id of RTL_CHECKS) addCheck(env, { id, status: "NOT_APPLICABLE", reason: "rtl-disabled", evidence: context });
        await motionCheck(session, env, context);
        addCheck(env, { id: "render-console-errors", status: consoleErrors.length ? "FAIL" : "PASS", blocking: true, evidence: { ...context, errors: [...consoleErrors] } });
      }
    }
    if (compare && !compared) {
      await session.send("Emulation.setDeviceMetricsOverride", { width: compare.width, height, deviceScaleFactor: 1, mobile: false });
      await navigate(url);
      const { data: png } = await session.send("Page.captureScreenshot", { format: "png", captureBeyondViewport: false });
      addCheck(env, referenceCloneCheck(compare.image, decodePng(Buffer.from(png, "base64")), { refId: compare.id, width: compare.width }));
    }
    if (server) env.run.inputs = [...server.inputs.values()].sort((a, b) => a.path.localeCompare(b.path));
    emit(); return exitCodeFor(env);
  } catch (error) {
    env.limits.push(`Run interrupted: ${error.message}`);
    for (const id of [...CHECKS, ...RTL_CHECKS]) addCheck(env, { id, status: "SKIPPED", reason: "render-interrupted", evidence: { detail: error.message } });
    if (compare && !env.checks.some((check) => check.id === CLONE_CHECK)) addCheck(env, { id: CLONE_CHECK, status: "SKIPPED", reason: "render-interrupted", evidence: { detail: error.message } });
    emit(); throw error;
  } finally {
    process.off("SIGINT", sigint); process.off("SIGTERM", sigterm);
    await cleanup();
  }
}
