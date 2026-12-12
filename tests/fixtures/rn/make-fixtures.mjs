// Original synthetic inputs. These package stubs are NOT installed packages.
// Regenerate inputs and doctor goldens: node tests/fixtures/rn/make-fixtures.mjs
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { collectDoctor } from "../../../skills/provenia/scripts/cmd/doctor.mjs";
import { stableStringify } from "../../../skills/provenia/scripts/lib/hash.mjs";
const root = dirname(fileURLToPath(import.meta.url));
function write(path, value) { mkdirSync(dirname(path), { recursive: true }); writeFileSync(path, typeof value === "string" ? value : stableStringify(value) + "\n"); }
export function goldenDoctor(project) {
  const env = collectDoctor(project, { now: new Date("2026-12-12T00:00:00Z"), backend: () => ({ backend: "none" }), mobile: () => ({ adb: null, androidCli: null, agentDevice: null, emulator: null, simctl: null, devices: [] }) });
  // Only host-dependent fields are normalized. The entire detected stack stays intact.
  env.node = env.run.node = "<node>"; env.os = "<os>"; env.target = "<root>";
  return env;
}
const managers = {
  "swap-on": "// Synthetic source contract, not copied from React Native.\nexport const doLeftAndRightSwapInRTL = NativeConstants.doLeftAndRightSwapInRTL;\nexport function swapLeftAndRightInRTL(value) { return NativeManager.swap(value); }\n",
  "swap-off-deprecated": "// Synthetic source contract, not copied from React Native.\nexport const doLeftAndRightSwapInRTL = false;\n/** deprecated: no-op */\nexport function swapLeftAndRightInRTL(value) {}\n",
};
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  for (const [name, source] of Object.entries(managers)) write(join(root, "i18n", name, "I18nManager.js"), source);
  write(join(root, "i18n/absent/.gitkeep"), "");
  for (const [name, nw, engine, swap] of [
    ["nativewind-v4-good", "4.2.7", "react-native-css-interop", "swap-on"],
    ["nativewind-v5-bad", "5.0.0-rc.2", "react-native-css", "swap-on"],
    ["swap-off-deprecated", "4.2.7", "react-native-css-interop", "swap-off-deprecated"],
    ["absent", "4.2.7", "react-native-css-interop", "absent"],
  ]) {
    const project = join(root, name);
    const dependencies = { expo: "58.0.0", react: "19.0.0", "react-native": "0.89.0", "expo-localization": "58.0.5", nativewind: nw, [engine]: engine === "react-native-css" ? "4.0.0-rc.1" : "0.2.7", tailwindcss: engine === "react-native-css" ? "4.1.12" : "3.4.0" };
    write(join(project, "package.json"), { private: true, dependencies });
    for (const [pkg, version] of Object.entries(dependencies)) write(join(project, "node_modules", pkg, "package.json"), { name: pkg, version });
    if (managers[swap]) write(join(project, "node_modules/react-native/Libraries/ReactNative/I18nManager.js"), managers[swap]);
    write(join(project, "babel.config.js"), "module.exports = { presets: ['babel-preset-expo', 'nativewind/babel'] };\n");
    write(join(project, "metro.config.js"), "module.exports = withNativeWind({}, { input: './global.css' });\n");
    write(join(project, "tailwind.config.js"), "module.exports = { content: ['./app/**'] };\n");
    write(join(project, "global.css"), "@tailwind base;\n@tailwind components;\n@tailwind utilities;\n");
    write(join(project, "app.json"), { expo: { platforms: ["android", "ios", "web"], newArchEnabled: true, userInterfaceStyle: "automatic", android: { package: "com.example.fixture" }, plugins: [["expo-localization", { supportsRTL: true, forcesRTL: false, supportedLocales: { android: ["en", "ar"], ios: ["en", "ar"] } }]] } });
    write(join(project, "doctor.expected.json"), goldenDoctor(project));
    console.log(`${name}: wrote doctor.expected.json from collectDoctor`);
  }
  const next = join(root, "next");
  write(join(next, "package.json"), { private: true, dependencies: { next: "16.0.0", react: "19.0.0", "react-dom": "19.0.0", tailwindcss: "4.1.12" } });
  for (const [name, version] of Object.entries({ next: "16.0.0", react: "19.0.0", "react-dom": "19.0.0", tailwindcss: "4.1.12" })) write(join(next, "node_modules", name, "package.json"), { name, version });
  write(join(next, "app/layout.tsx"), "// Static routing marker only; not executable.\n");
  write(join(next, "global.css"), "@import 'tailwindcss';\n");
  write(join(next, "doctor.expected.json"), goldenDoctor(next));
  console.log("next: wrote doctor.expected.json from collectDoctor");
}
