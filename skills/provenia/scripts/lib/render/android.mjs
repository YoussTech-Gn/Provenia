import { spawnSync } from "node:child_process";
import { mkdirSync, rmdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, relative, resolve } from "node:path";
import { UsageError } from "../args.mjs";
import { createEnvelope, EXIT, exitCodeFor, writeEnvelope } from "../envelope.mjs";
import { sha256, sha256File } from "../hash.mjs";
import { detectMobileTools, executable } from "../mobile-tools.mjs";
import { loadProject } from "../project.mjs";
import { loadSchema, validate } from "../schema.mjs";
import { addNativeChecks, nativeConfigs } from "./native-evidence.mjs";
import { parseUiTree } from "./uitree.mjs";

const FILE = "render-android.json";
const DEVICE_TREE = "/sdcard/provenia-ui.xml";
const LANGUAGE_TAG = /^[a-z]{2,8}(?:-[a-z0-9]{1,8})*$/i;
function isRtl(tag) {
  if (!tag) return false;
  const locale = new Intl.Locale(tag);
  return (locale.getTextInfo?.() ?? locale.textInfo).direction === "rtl";
}
const remoteQuote = (value) => "'" + value.replaceAll("'", "'\\''") + "'";
const serialPattern = /^[\w.:%[\]-]+$/;

function adbRunner(log) {
  return (path, args, env, output = "text") => {
    const proc = spawnSync(path, args, { env, windowsHide: true, timeout: 15000, maxBuffer: 32 * 1024 * 1024 });
    const bytes = proc.stdout ?? Buffer.alloc(0);
    const stdout = output === "text" ? bytes.toString("utf8").trim() : "";
    const stderr = proc.stderr?.toString("utf8").trim() ?? "";
    const ok = !proc.error && proc.status === 0 && !/^(?:Error(?:\s|:)|Exception:|Remote Exception:|Unknown package )/im.test(stdout);
    const reason = ok ? "" : proc.error?.message || stderr || stdout || "adb exit " + proc.status;
    log.push({ argv: ["adb", ...args], status: proc.status, ok, stdout, stderr,
      ...(output === "artifact" ? { bytes: bytes.length, sha256: sha256(bytes) } : {}),
      ...(reason ? { reason } : {}) });
    return { ok, reason, stdout, bytes };
  };
}

function readValue(shell, args, parse) {
  const result = shell(...args);
  return result.ok ? parse(result.stdout) : undefined;
}

function setting(name, read, argsFor, matches = (a, b) => a === b) {
  return { name, read, argsFor, matches, original: read(), dirty: false };
}

function applySetting(shell, entry, value) {
  if (entry.original === undefined) return false;
  const current = entry.read();
  if (current === undefined) return false;
  if (entry.matches(current, value)) return true;
  entry.dirty = true;
  return shell(...entry.argsFor(value)).ok && entry.matches(entry.read(), value);
}

function makeSettings(shell, pkg, localeAvailable) {
  const font = setting("font-scale", () => readValue(shell, ["settings", "get", "system", "font_scale"], (s) =>
    s === "null" || (/^\d+(?:\.\d+)?$/.test(s) && Number(s) > 0) ? s : undefined),
  (value) => value === "null" ? ["settings", "delete", "system", "font_scale"] : ["settings", "put", "system", "font_scale", value],
  (a, b) => a === "null" || b === "null" ? a === b : a !== undefined && Number(a) === Number(b));
  const night = setting("night-mode", () => readValue(shell, ["cmd", "uimode", "night"],
    (s) => /^Night mode:\s*(auto|yes|no|custom_schedule|custom_bedtime)$/i.exec(s)?.[1].toLowerCase()),
  (value) => ["cmd", "uimode", "night", value]);
  const forced = setting("force-rtl", () => readValue(shell, ["settings", "get", "global", "debug.force_rtl"],
    (s) => ["null", "0", "1"].includes(s) ? s : undefined),
  (value) => value === "null" ? ["settings", "delete", "global", "debug.force_rtl"] : ["settings", "put", "global", "debug.force_rtl", value]);
  const locale = localeAvailable ? setting("app-locale", () => readValue(shell, ["cmd", "locale", "get-app-locales", pkg], (s) => {
    const locales = /\bare \[([^\]]*)\]$/.exec(s)?.[1];
    if (locales === "" || locales?.split(",").every((tag) => LANGUAGE_TAG.test(tag))) return locales;
    return undefined;
  }), (value) => ["cmd", "locale", "set-app-locales", pkg, ...(value ? ["--locales", value] : [])]) : null;
  return { font, night, forced, locale };
}

function openScreenArgs(pkg, uri) {
  return ["am", "start", "-a", "android.intent.action.VIEW", "-d", remoteQuote(uri), pkg];
}

function restoreSettings(shell, serial, pkg, uri, entries) {
  const commands = [];
  const command = (args) => ["adb", "-s", serial, "shell", ...args].join(" ");
  for (const entry of entries.filter((value) => value?.dirty).reverse()) {
    const args = entry.argsFor(entry.original);
    const set = shell(...args), readBack = entry.read();
    if (!set.ok || !entry.matches(readBack, entry.original)) commands.push(command(args));
  }
  if (entries.some((entry) => entry?.name === "force-rtl" && entry.dirty)) {
    const stop = ["am", "force-stop", pkg], start = openScreenArgs(pkg, uri);
    if (!shell(...stop).ok || !shell(...start).ok) commands.push(command(stop), command(start));
  }
  return { ok: !commands.length, ...(commands.length ? { commands } : {}) };
}

function captureScreen({ screen, stem, uri, shell, adb, save }) {
  const result = { name: screen.name, idle: false };
  if (!uri) return { ...result, reason: "rtl-screen-link-required" };
  const launched = shell(...openScreenArgs(adb.pkg, uri));
  if (!launched.ok) return { ...result, reason: "deep-link-failed" };
  let prior, tree;
  for (let attempt = 0; attempt < 4; attempt++) {
    const dump = shell("uiautomator", "dump", DEVICE_TREE);
    if (!dump.ok || !/dumped\b/i.test(dump.stdout)) return { ...result, reason: "ui-tree-dump-failed" };
    const capture = adb.run(["exec-out", "cat", DEVICE_TREE], "artifact");
    if (!capture.ok || !capture.bytes.length) return { ...result, reason: "ui-tree-read-failed" };
    tree = capture.bytes;
    if (prior?.equals(tree)) { result.idle = true; break; }
    prior = tree;
  }
  result.tree = save(stem + "-tree.xml", tree);
  if (!result.idle) return { ...result, reason: "screen-not-idle" };
  result.previousTree = save(stem + "-previous.xml", prior);
  try {
    if (parseUiTree(tree.toString("utf8"))[0].package !== adb.pkg) return { ...result, reason: "app-tree-unavailable" };
  } catch {
    return { ...result, reason: "ui-tree-unreadable" };
  }
  const screenshot = adb.run(["exec-out", "screencap", "-p"], "artifact");
  if (!screenshot.ok || !screenshot.bytes.length) return { ...result, reason: "screenshot-failed" };
  result.screenshot = save(stem + ".png", screenshot.bytes);
  const insets = adb.run(["shell", "dumpsys", "window"], "artifact");
  if (insets.ok) result.insets = save(stem + "-window.txt", insets.bytes);
  return result;
}

function validateLink(uri) {
  return typeof uri === "string" && !/[\u0000-\u001f\u007f]/.test(uri) && /^[a-z][a-z0-9+.-]*:.+/i.test(uri);
}

function rtlLink(mobile, screen) {
  if (!mobile.rtlDeeplink) return null;
  if (validateLink(screen.arabicState)) return screen.arabicState;
  if (mobile.rtlDeeplink.includes("{screen}")) return mobile.rtlDeeplink.replaceAll("{screen}", encodeURIComponent(screen.name));
  return mobile.screens.length === 1 ? mobile.rtlDeeplink : null;
}

function runConfigs(env, config, device, shell, run, save) {
  const mobile = config.mobile, pkg = mobile.package;
  const systemLocale = readValue(shell, ["getprop", "persist.sys.locale"], (s) => LANGUAGE_TAG.test(s) ? s : undefined);
  const localeHelp = device.apiLevel >= 33 ? shell("cmd", "locale", "help") : null;
  const localeAvailable = localeHelp?.ok && /\bget-app-locales\b/.test(localeHelp.stdout) && /\bset-app-locales\b/.test(localeHelp.stdout);
  const { font, night, forced, locale } = makeSettings(shell, pkg, localeAvailable);
  const settings = [font, night, forced, locale];
  if (font.original === undefined || night.original === undefined || forced.original === undefined ||
      device.apiLevel >= 33 && locale?.original === undefined) {
    env.captureReason = "original-settings-unreadable";
    return;
  }
  const declared = mobile.supportedLocales ?? config.locales ?? [];
  const ltr = declared.find((tag) => !isRtl(tag));
  const rtl = declared.find((tag) => /^ar(?:-|$)/i.test(tag)) ?? "ar";
  const originalLocale = locale?.original.split(",")[0] || systemLocale;
  if (!originalLocale || isRtl(originalLocale) && (!locale || !ltr)) {
    env.captureReason = "ltr-baseline-unavailable";
    return;
  }
  const plan = nativeConfigs(config);
  try {
    for (const [index, mode] of plan.entries()) {
      const record = { id: mode.id, fontScale: mode.fontScale, night: mode.night, direction: mode.direction, screens: [] };
      env.configs.push(record);
      const rtlMode = mode.direction === "rtl", devProbe = rtlMode && !locale && mobile.rtlDeeplink;
      let reason;
      if (rtlMode && !locale && !devProbe) reason = "rtl-switch-unavailable";
      else if (!applySetting(shell, font, String(mode.fontScale))) reason = "font-scale-setting-unconfirmed";
      else if (!applySetting(shell, night, mode.night)) reason = "night-setting-unconfirmed";
      else if (locale && !applySetting(shell, locale, rtlMode ? rtl : isRtl(originalLocale) ? ltr : locale.original)) reason = "app-locale-setting-unconfirmed";
      else {
        const force = devProbe ? "1" : forced.original === "null" ? "null" : "0";
        const current = forced.read();
        if (!applySetting(shell, forced, force)) reason = "force-rtl-setting-unconfirmed";
        else if (current !== force && !shell("am", "force-stop", pkg).ok) reason = "force-rtl-relaunch-failed";
      }
      for (const [screenIndex, screen] of mobile.screens.entries()) {
        const uri = devProbe ? rtlLink(mobile, screen) : screen.deeplink;
        record.screens.push(reason ? { name: screen.name, idle: false, reason } :
          captureScreen({ screen, stem: index + "-" + screenIndex, uri, shell, adb: { run, pkg }, save }));
      }
    }
  } finally {
    env.restore = restoreSettings(shell, device.serial, pkg, mobile.screens[0].deeplink, settings);
  }
}

export function renderAndroid(argv, flags, positionals) {
  if (positionals.length) throw new UsageError("render --target android reads the app and screen links from --root");
  if (flags.serial && !serialPattern.test(flags.serial)) throw new UsageError("invalid adb serial");
  const root = resolve(flags.root ?? process.cwd());
  const project = loadProject(root), config = project.config, mobile = config?.mobile;
  if (!config || validate(config, loadSchema("config")).length || !mobile || !/^[a-z][\w]*(?:\.[a-z][\w]*)+$/i.test(mobile.package ?? "") ||
      !mobile.screens?.length || new Set(mobile.screens.map(({ name }) => name)).size !== mobile.screens.length ||
      mobile.screens.some(({ deeplink, arabicState }) => !validateLink(deeplink) || arabicState && !validateLink(arabicState)) ||
      mobile.rtlDeeplink && !validateLink(mobile.rtlDeeplink) ||
      (mobile.supportedLocales ?? config.locales ?? []).some((tag) => !LANGUAGE_TAG.test(tag))) {
    throw new UsageError("render --target android requires valid project config, package, unique screens and deep links");
  }
  const env = createEnvelope({ tool: "render", target: mobile.package, surface: "android", backend: "adb", argv,
    inputs: [{ path: ".provenia/config.json", sha256: sha256File(join(root, ".provenia/config.json")) }],
    limits: ["Only configured deep-linked screen states are sampled.", "The device app is already installed. The project source hash does not attest the APK build."],
    extra: { controller: "adb", app: { package: mobile.package, sourceHash: project.sourceHash }, configs: [], restore: { ok: true }, deviceCommands: [] } });
  const out = flags.out ?? join(".provenia", "native", env.run.id);
  const folder = /\.json$/.test(out) ? dirname(resolve(root, out)) : resolve(root, out);
  mkdirSync(folder, { recursive: true });
  const save = (name, bytes) => {
    const path = env.run.id + "-" + name;
    const target = join(folder, path), digest = sha256(bytes);
    writeFileSync(target, bytes);
    env.run.inputs.push({ path: relative(root, target), sha256: digest });
    return { path, sha256: digest };
  };

  const invoke = adbRunner(env.deviceCommands);
  const tools = detectMobileTools({ probe: true, serial: flags.serial, run: invoke,
    find: (name, host, os) => name === "adb" ? executable(name, host, os) : null });
  const attached = tools.devices.filter((device) => device.state === "device");
  const device = attached.find((item) => !flags.serial || item.serial === flags.serial);
  if (!tools.adb) env.captureReason = "no-adb";
  else if (tools.adb.reason) env.captureReason = "device-listing-failed";
  else if (!flags.serial && attached.length > 1) env.captureReason = "multiple-devices";
  else if (!device) env.captureReason = flags.serial ? "selected-device-unavailable" : "no-device";
  else if (!serialPattern.test(device.serial)) env.captureReason = "unsupported-device-serial";
  else {
    const lock = join(tmpdir(), "provenia-android-" + sha256(device.serial).slice(0, 20));
    try { mkdirSync(lock); } catch (error) {
      env.captureReason = error.code === "EEXIST" ? "device-render-in-progress" : "device-lock-unavailable";
    }
    if (!env.captureReason) {
      try {
        const host = { ...process.env, ADB_SERVER_SOCKET: process.env.ADB_SERVER_SOCKET ?? "tcp:localhost:5037" };
        const run = (args, output) => invoke(tools.adb.path, ["-s", device.serial, ...args], host, output);
        const shell = (...args) => run(["shell", ...args]);
        const fingerprint = readValue(shell, ["getprop", "ro.build.fingerprint"], (s) => s || undefined);
        const version = readValue(shell, ["dumpsys", "package", mobile.package], (s) => /^\s*versionName=(\S+)/m.exec(s)?.[1]);
        env.device = { ...device, ...(fingerprint ? { fingerprint } : {}) };
        if (version) env.app.version = version;
        if (!fingerprint || !version || !device.apiLevel || !device.size || !device.density || device.model === "unknown" ||
            !device.capabilities?.uiAutomatorAvailable || !device.capabilities?.screenshotAvailable) {
          env.captureReason = "device-or-app-metadata-unavailable";
        } else runConfigs(env, config, device, shell, run, save);
      } finally {
        rmdirSync(lock);
      }
    }
  }
  addNativeChecks(env, folder, config);
  const errors = validate(env, loadSchema("envelope"));
  if (errors.length) throw new Error("invalid Android render envelope: " + errors.join("; "));
  const path = writeEnvelope(env, { out, root, file: FILE });
  if (flags.json) process.stdout.write(JSON.stringify(env) + "\n");
  else if (!flags.quiet) process.stdout.write("render android: " + (env.captureReason ?? "complete") + "; " + path + "\n");
  return env.checks.every(({ status }) => status === "SKIPPED") ? EXIT.NO_CAPABILITY : exitCodeFor(env);
}
