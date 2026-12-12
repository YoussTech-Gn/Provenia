// Project stack for lint. doctor owns the full report; lint reads the same files so rules can
// resolve versions and I18nManager's swap without waiting on that command.
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

export function detectStack(root) {
  const pkg = readJson(join(root, "package.json")) ?? {};
  const deps = { ...pkg.dependencies, ...pkg.devDependencies, ...pkg.peerDependencies };
  const packages = Object.entries(deps).map(([name, declared]) => {
    const range = String(declared);
    const cleaned = range.replace(/^[\^~]/, "");
    const installedPath = join(root, "node_modules", name, "package.json");
    const installedJson = readJson(installedPath);
    return {
      name,
      declared: cleaned,
      installed: installedJson?.version ?? null,
      source: installedJson ? "node_modules" : "declared",
    };
  });
  const names = new Set(Object.keys(deps));
  const hasExpo = names.has("expo");
  const hasRn = names.has("react-native");
  const hasNext = names.has("next");
  const hasHtml = existsSync(join(root, "index.html"));
  let kind = "unknown";
  if ((hasExpo || hasRn) && hasNext) kind = "mixed";
  else if (hasExpo) kind = "expo";
  else if (hasRn) kind = "react-native";
  else if (hasNext) kind = "next";
  else if (hasHtml) kind = "web-static";

  const versionOf = (name) => {
    const found = packages.find((p) => p.name === name);
    return found?.installed || found?.declared || null;
  };
  let system = "other";
  let major = null;
  let engine = null;
  if (names.has("nativewind")) {
    system = "nativewind";
    const v = versionOf("nativewind");
    major = v ? Number(v.split(".")[0]) : null;
    if (names.has("react-native-css")) engine = "react-native-css";
    else engine = major != null && major >= 5 ? "react-native-css" : "react-native-css-interop";
  } else if (hasRn || hasExpo) system = "stylesheet";

  const i18nPath = join(root, "node_modules/react-native/Libraries/ReactNative/I18nManager.js");
  const swap = existsSync(i18nPath) ? inferSwap(readFileSync(i18nPath, "utf8")) : { swapInRtl: "unknown", swapEvidence: "I18nManager.js not in the project" };

  const app = readJson(join(root, "app.json"));
  const expo = app?.expo ?? null;
  const blob = readConfigBlob(root);
  return {
    kind,
    packages,
    styling: {
      system,
      major: Number.isFinite(major) ? major : null,
      engine,
      secondSystems: [],
      tokenFiles: [],
      configMismatch: mismatchDetail(major, blob),
    },
    rn: { version: versionOf("react-native"), ...swap },
    expo: expo ? {
      newArchEnabled: expo.newArchEnabled ?? null,
      userInterfaceStyle: expo.userInterfaceStyle ?? null,
      supportsRTL: supportsFlag(expo),
    } : null,
  };
}

export function inferSwap(source) {
  if (!source || !/doLeftAndRightSwapInRTL|swapLeftAndRightInRTL/.test(source)) {
    return { swapInRtl: "unknown", swapEvidence: "swap symbol absent" };
  }
  const off = /doLeftAndRightSwapInRTL\s*[:=]\s*false/.test(source)
    || /swapLeftAndRightInRTL\s*[:=]\s*false/.test(source)
    || /doLeftAndRightSwapInRTL[\s\S]{0,120}return\s+false/.test(source)
    || /swapLeftAndRightInRTL[\s\S]{0,120}return\s+false/.test(source);
  if (off) return { swapInRtl: "off", swapEvidence: "swap set false" };
  return { swapInRtl: "on", swapEvidence: "swap set true or left at the default" };
}

function mismatchDetail(major, blob) {
  if (major == null || !blob.trim()) return null;
  const hasBabelV4 = blob.includes("nativewind/babel");
  const hasWithV4 = /withNativeWind\s*\(/.test(blob);
  const hasWithV5 = /withNativewind\s*\(/.test(blob);
  const hasTheme = blob.includes("nativewind/theme");
  if (major === 4 && !hasBabelV4 && (hasWithV5 || hasTheme)) {
    return "NativeWind 4 project uses the v5 spelling (withNativewind or nativewind/theme) and does not load nativewind/babel";
  }
  if (major >= 5 && (hasBabelV4 || (hasWithV4 && !hasWithV5))) {
    return "NativeWind 5 project uses the v4 spelling (nativewind/babel or withNativeWind)";
  }
  return null;
}

function supportsFlag(expo) {
  const plugins = expo.plugins ?? [];
  for (const plugin of plugins) {
    const opts = Array.isArray(plugin) ? plugin[1] : null;
    const name = Array.isArray(plugin) ? plugin[0] : plugin;
    if (name === "expo-localization" && opts && Object.hasOwn(opts, "supportsRTL")) return opts.supportsRTL;
  }
  return null;
}

function readConfigBlob(root) {
  const names = ["babel.config.js", "babel.config.cjs", "metro.config.js", "app.json", "global.css", "tailwind.config.js", "tailwind.config.ts"];
  return names.map((name) => {
    const p = join(root, name);
    return existsSync(p) ? readFileSync(p, "utf8") : "";
  }).join("\n");
}

function readJson(path) {
  if (!existsSync(path)) return null;
  try { return JSON.parse(readFileSync(path, "utf8")); } catch { return null; }
}

export function walkFiles(root, skipDir = () => false) {
  const out = [];
  const visit = (dir) => {
    let entries = [];
    try { entries = readdirSync(dir); } catch { return; }
    for (const name of entries) {
      const p = join(dir, name);
      let st;
      try { st = statSync(p); } catch { continue; }
      if (st.isDirectory()) {
        if (skipDir(name, p)) continue;
        visit(p);
      } else out.push(p);
    }
  };
  visit(root);
  return out;
}
