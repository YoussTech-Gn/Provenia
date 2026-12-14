import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { SKILL_DIR } from "./envelope.mjs";
import { files, json, text, projectRoots, slashRelative } from "./project-files.mjs";
import { configLiteral } from "./config-literal.mjs";

const PACKAGES = ["next", "react", "react-dom", "expo", "expo-router", "expo-localization", "expo-font", "react-native", "react-native-web", "nativewind", "react-native-css", "react-native-css-interop", "tailwindcss", "react-native-reanimated", "react-native-safe-area-context", "react-native-unistyles", "tamagui", "@shopify/restyle", "twrnc", "styled-components"];
const STYLING = { nativewind: "nativewind", "react-native-unistyles": "unistyles", tamagui: "tamagui", "@shopify/restyle": "restyle", twrnc: "twrnc", "styled-components": "styled-components" };
const major = (version) => Number(/^(?:[~^]|>=?\s*)?(\d+)/.exec(version ?? "")?.[1]) || null;
const escape = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

function lockedVersion(root, name) {
  const npm = json(join(root, "package-lock.json"));
  const npmVersion = npm?.packages?.[`node_modules/${name}`]?.version ?? npm?.dependencies?.[name]?.version;
  if (npmVersion) return npmVersion;
  // Only read the version attached to this exact package selector, never a nearby package.
  const pnpm = text(join(root, "pnpm-lock.yaml"));
  const selector = new RegExp(`^\\s{2,}['"]?/?${escape(name)}(?:@|/)(\\d+[^\\s:'"(]*)[^\\n]*:`, "m").exec(pnpm);
  if (selector) return selector[1];
  const importer = new RegExp(`^\\s+['"]?${escape(name)}['"]?:\\s*\\n\\s+specifier:[^\\n]*\\n\\s+version:\\s*['"]?([^\\s'"(]+)`, "m").exec(pnpm);
  if (importer) return importer[1];
  const yarn = text(join(root, "yarn.lock"));
  for (const block of yarn.split(/\n(?=\S)/)) {
    if (new RegExp(`(?:^|["', ])${escape(name)}@`).test(block.split("\n")[0])) {
      const version = /\n\s+version(?:\s+|:\s*)["']?([^\s"']+)/.exec(block)?.[1];
      if (version) return version;
    }
  }
  const bunText = text(join(root, "bun.lock"));
  if (bunText) {
    try {
      const bun = JSON.parse(bunText.replace(/,\s*([}\]])/g, "$1"));
      const entry = bun.packages?.[name]?.[0];
      if (typeof entry === "string" && entry.startsWith(`${name}@`)) return entry.slice(name.length + 1);
    } catch { /* Non-JSON lockfiles cannot establish an installed version. */ }
  }
  return null;
}

export function readExpoConfig(root, paths = files(root)) {
  const app = json(join(root, "app.json"));
  if (app) return { ...app.expo ?? app, parsed: "json" };
  const config = paths.find((p) => /^app\.config\.(?:js|ts|mjs|cjs|json)$/.test(p));
  if (!config) return { parsed: null };
  if (config.endsWith(".json")) { const data = json(join(root, config)); return { ...data.expo ?? data, parsed: "json" }; }
  const source = text(join(root, config));
  // Regex results are explicitly labelled; computed values stay unknown.
  return { parsed: "regex", newArchEnabled: configLiteral(source, "newArchEnabled"), platforms: configLiteral(source, "platforms"), userInterfaceStyle: configLiteral(source, "userInterfaceStyle"), plugins: configLiteral(source, "plugins") ?? [],
    android: configLiteral(source, "android"), ios: configLiteral(source, "ios") };
}

// unverified-pair (decision D-15: a lead, never blocking). The ceiling is data: NW-06.verifiedCeiling
// holds the highest Expo / React Native pair a NativeWind document names, with its source.
export function pairCompat(fact, versions) {
  const listed = (fact?.appliesTo ?? []).some((item) => item.package === "nativewind" && item.versions === versions.nativewind);
  const ceiling = fact?.verifiedCeiling ?? {};
  const expoMajor = (v) => Number(/^(\d+)/.exec(v ?? "")?.[1]);
  const rnMinor = (v) => Number(/^0\.(\d+)/.exec(v ?? "")?.[1]);
  const above = (value, limit, part) => { const a = part(value), b = part(limit); return !Number.isFinite(b) || (Number.isFinite(a) && a > b); };
  const ok = listed && !above(versions.expo, ceiling.expo, expoMajor) && !above(versions["react-native"], ceiling["react-native"], rnMinor);
  return ok ? null : { id: "unverified-pair", detail: `NW-06 does not verify this NativeWind ${versions.nativewind} / Expo ${versions.expo} / React Native ${versions["react-native"]} pair.`, certainty: "lead" };
}

export function detectStack(root) {
  const roots = projectRoots(root), paths = files(root), packages = [], kinds = new Set();
  const configs = [];
  for (const project of roots) {
    const manifest = json(join(project, "package.json")) ?? {};
    const declared = { ...manifest.peerDependencies, ...manifest.devDependencies, ...manifest.dependencies, ...manifest.optionalDependencies };
    const fontNames = Object.keys(declared).filter((name) => name.startsWith("@expo-google-fonts/"));
    for (const directory of new Set([project, root])) {
      const scope = join(directory, "node_modules/@expo-google-fonts");
      if (existsSync(scope)) fontNames.push(...readdirSync(scope, { withFileTypes: true }).filter((entry) => entry.isDirectory()).map((entry) => `@expo-google-fonts/${entry.name}`));
    }
    const names = [...PACKAGES, ...new Set(fontNames.sort())];
    const local = [];
    for (const name of names) {
      const stub = json(join(project, "node_modules", name, "package.json")) ?? (project !== root ? json(join(root, "node_modules", name, "package.json")) : null);
      const locked = !stub?.version ? lockedVersion(project, name) ?? (project !== root ? lockedVersion(root, name) : null) : null;
      const entry = { name, declared: declared[name] ?? null, installed: stub?.version ?? locked ?? declared[name] ?? null,
        source: stub?.version ? "node_modules" : locked ? "lockfile" : declared[name] ? "declared" : "absent" };
      if (roots.length > 1) entry.project = slashRelative(root, project) || ".";
      packages.push(entry); local.push(entry);
    }
    const has = (name) => local.some((p) => p.name === name && p.source !== "absent");
    if (has("next")) kinds.add("next");
    if (has("expo") && has("react-native")) kinds.add("expo");
    else if (has("react-native")) kinds.add("react-native");
    configs.push({ root: project, config: readExpoConfig(project), hasExpo: has("expo") });
  }
  const present = (name) => packages.find((p) => p.name === name && p.source !== "absent");
  const version = (name) => present(name)?.installed ?? null;
  const kind = kinds.size > 1 ? "mixed" : [...kinds][0] ?? (paths.some((p) => /\.(html|css)$/.test(p)) ? "web-static" : paths.some((p) => /\.(swift|kt)$|(?:^|\/)build\.gradle(?:\.kts)?$|(?:^|\/)pubspec\.yaml$/.test(p)) ? "native-other" : "unknown");
  const primary = Object.keys(STYLING).find(present);
  const nwMajor = present("nativewind") ? major(version("nativewind")) : null;
  const styling = { system: primary ? STYLING[primary] : present("react-native") ? "stylesheet" : present("tailwindcss") ? "tailwind-web" : "css", major: nwMajor,
    engine: nwMajor === 4 ? "react-native-css-interop" : nwMajor === 5 ? "react-native-css" : null,
    tokenFiles: paths.filter((p) => /(?:^|\/)(?:tailwind\.config\.[^/]+|global\.css|(?:theme|colors)\.(?:ts|js)|tokens[^/]*\.(?:css|json|ts|js))$/.test(p)),
    secondSystems: Object.keys(STYLING).filter((name) => name !== primary && present(name)) };
  const compat = [];
  if (present("nativewind")) {
    // Keep checks within each workspace; one app's valid config cannot mask another's mismatch.
    for (const project of roots) {
      const scope = slashRelative(root, project);
      const local = packages.find((p) => p.name === "nativewind" && p.source !== "absent" && (!p.project || p.project === (scope || ".")));
      if (!local) continue;
      const localMajor = major(local.installed);
      const configsText = files(project).filter((p) => /^(?:(?:babel|metro|tailwind)\.config\.[^/]+|global\.css)$/.test(p)).map((p) => text(join(project, p))).join("\n");
      const mismatch = localMajor === 4 ? !/nativewind\/babel/.test(configsText) || !/\bwithNativeWind\b/.test(configsText)
        : localMajor === 5 ? /nativewind\/babel/.test(configsText) || !/\bwithNativewind\b/.test(configsText) || !/@import\s+["']nativewind\/theme["']/.test(configsText) : false;
      if (mismatch) compat.push({ id: "nativewind-config-mismatch", detail: `NativeWind ${localMajor} configuration does not match its expected Babel, Metro or CSS spelling${scope ? ` in ${scope}` : ""}.`, certainty: local.source === "declared" ? "lead" : "certain" });
    }
    const facts = json(join(SKILL_DIR, "assets/data/nativewind-support.json"));
    const fact = facts.facts.find((f) => f.id === "NW-06");
    const pair = pairCompat(fact, { nativewind: version("nativewind"), expo: version("expo"), "react-native": version("react-native") });
    if (pair) compat.push(pair);
  }
  const expoSource = configs.find((item) => item.hasExpo), app = expoSource?.config;
  const plugin = app?.plugins?.find((p) => (Array.isArray(p) ? p[0] : p) === "expo-localization");
  const options = Array.isArray(plugin) ? plugin[1] ?? {} : {};
  const localization = { supportsRTL: options.supportsRTL ?? true, forcesRTL: options.forcesRTL ?? false, supportedLocales: options.supportedLocales ?? app?.supportedLocales ?? null };
  const expo = app ? { sdk: major(version("expo")), newArch: app.newArchEnabled ?? null, parsed: app.parsed, platforms: app.platforms ?? ["android", "ios", "web"], plugins: app.plugins ?? [], userInterfaceStyle: app.userInterfaceStyle ?? null,
    localization: present("expo-localization") || plugin ? localization : null, package: app.android?.package ?? app.ios?.bundleIdentifier ?? null } : null;
  let rn = null;
  if (present("react-native")) {
    const installedRoot = roots.find((p) => existsSync(join(p, "node_modules/react-native/Libraries/ReactNative/I18nManager.js"))) ?? root;
    const manager = text(join(installedRoot, "node_modules/react-native/Libraries/ReactNative/I18nManager.js"));
    const lines = manager.split(/\r?\n/), nearby = lines.flatMap((line, index) => /swapLeftAndRightInRTL/.test(line) ? [lines.slice(Math.max(0, index - 5), index + 6).join("\n")] : []).join("\n");
    const swapInRtl = /deprecated|no[- ]op/i.test(nearby) ? "off" : /doLeftAndRightSwapInRTL/.test(manager) ? "on" : "unknown";
    const manifests = paths.filter((p) => /(?:^|\/)android\/.*AndroidManifest\.xml$/.test(p));
    const plist = paths.filter((p) => /(?:^|\/)ios\/.*Info\.plist$/.test(p));
    const androidValue = manifests.map((p) => /android:supportsRtl\s*=\s*["'](true|false)["']/.exec(text(join(root, p)))?.[1]).find((v) => v !== undefined);
    const iosValue = plist.map((p) => /<key>RCTSupportsRTL<\/key>\s*<(true|false)\s*\//.exec(text(join(root, p)))?.[1]).find((v) => v !== undefined);
    rn = { version: version("react-native"), swapInRtl, swapEvidence: manager ? `${slashRelative(root, installedRoot) ? slashRelative(root, installedRoot) + "/" : ""}node_modules/react-native/Libraries/ReactNative/I18nManager.js (static inference)` : "I18nManager.js absent; native behavior unknown",
      rtlSupportDeclared: { android: androidValue !== undefined ? androidValue === "true" : paths.some((p) => /(?:^|\/)android\//.test(p)) ? null : expo ? localization.supportsRTL : null, ios: iosValue !== undefined ? iosValue === "true" : null } };
  }
  const hasApp = paths.some((p) => /(?:^|\/)(?:src\/)?app\/layout\.[^/]+$/.test(p)), hasPages = paths.some((p) => /(?:^|\/)(?:src\/)?pages\/_app\.[^/]+$/.test(p));
  return { kind, packages, styling, expo, rn, next: present("next") ? { version: version("next"), router: hasApp && hasPages ? "both" : hasApp ? "app" : hasPages ? "pages" : "unknown", tailwind: version("tailwindcss") } : null, compat };
}
