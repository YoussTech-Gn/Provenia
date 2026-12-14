import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, readdirSync, cpSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import { goldenDoctor } from "./fixtures/rn/make-fixtures.mjs";
import { detectStack, readExpoConfig } from "../skills/provenia/scripts/lib/stack.mjs";
import { detectMobileTools } from "../skills/provenia/scripts/lib/mobile-tools.mjs";
import { collectDoctor } from "../skills/provenia/scripts/cmd/doctor.mjs";
import { validate, loadSchema } from "../skills/provenia/scripts/lib/schema.mjs";
import { configLiteral } from "../skills/provenia/scripts/lib/config-literal.mjs";
const fixtures = fileURLToPath(new URL("./fixtures/rn/", import.meta.url));
const cli = fileURLToPath(new URL("../skills/provenia/scripts/provenia.mjs", import.meta.url));
const temp = () => mkdtempSync(join(tmpdir(), "provenia-doctor-"));
function write(root, path, data) { const target = join(root, path); mkdirSync(dirname(target), { recursive: true }); writeFileSync(target, typeof data === "string" ? data : JSON.stringify(data)); }

for (const name of ["nativewind-v4-good", "nativewind-v5-bad", "swap-off-deprecated", "absent", "next"]) test(`doctor golden: ${name}`, () => {
  const actual = goldenDoctor(join(fixtures, name));
  assert.deepEqual(actual, JSON.parse(readFileSync(join(fixtures, name, "doctor.expected.json"), "utf8")));
  assert.deepEqual(validate(actual, loadSchema("doctor")), []);
  assert.equal(actual.web.backend, "none"); assert.equal(actual.mobileTools.adb, null);
  if (name === "nativewind-v4-good") { assert.equal(actual.stack.kind, "expo"); assert.equal(actual.stack.styling.major, 4); assert.equal(actual.stack.styling.engine, "react-native-css-interop"); assert.equal(actual.stack.rn.swapInRtl, "on"); }
  if (name === "nativewind-v5-bad") { assert.equal(actual.stack.styling.major, 5); assert.equal(actual.stack.styling.engine, "react-native-css"); assert.ok(actual.stack.compat.some((c) => c.id === "nativewind-config-mismatch" && c.certainty === "certain")); }
  if (name === "absent") assert.equal(actual.stack.rn.swapInRtl, "unknown");
  if (name === "swap-off-deprecated") assert.equal(actual.stack.rn.swapInRtl, "off");
});
test("no tools is successful; stack discovery never executes config", () => {
  const root = temp(); write(root, "app.config.js", "throw new Error('must not run');\nmodule.exports={newArchEnabled:false,platforms:['android']};");
  const before = readdirSync(root);
  const result = collectDoctor(root, { backend: () => ({ backend: "none" }), mobile: () => detectMobileTools({ env: {}, find: () => null, run: () => assert.fail("tool must not run") }) });
  assert.equal(result.mobileTools.adb, null); assert.equal(result.web.backend, "none"); assert.deepEqual(readdirSync(root), before);
  assert.equal(readExpoConfig(root).newArchEnabled, false);
});
test("package precedence and all text lockfile formats", () => {
  const cases = {
    "package-lock.json": JSON.stringify({ packages: { "node_modules/react": { version: "19.0.0" } } }),
    "pnpm-lock.yaml": "lockfileVersion: '9.0'\npackages:\n  react@19.0.0:\n    resolution: {}\n",
    "yarn.lock": "\"react@^19\":\n  version \"19.0.0\"\n",
    "bun.lock": JSON.stringify({ packages: { react: ["react@19.0.0", "", {}, ""] } }),
  };
  for (const [lock, content] of Object.entries(cases)) {
    const root = temp(); write(root, "package.json", { dependencies: { react: "^19" } }); write(root, lock, content);
    const get = () => detectStack(root).packages.find((p) => p.name === "react");
    assert.equal(get().source, "lockfile", lock); assert.equal(get().installed, "19.0.0", lock);
    write(root, "node_modules/react/package.json", { version: "19.1.0" }); assert.equal(get().source, "node_modules"); assert.equal(get().installed, "19.1.0");
  }
  const root = temp(); write(root, "package.json", { dependencies: { react: "^19" } });
  assert.equal(detectStack(root).packages.find((p) => p.name === "react").source, "declared");
});
test("workspace and non-JS kinds, styling, tokens and Next routers", () => {
  const root = temp(); write(root, "package.json", { private: true, workspaces: ["apps/*"] });
  cpSync(join(fixtures, "next"), join(root, "apps/web"), { recursive: true });
  cpSync(join(fixtures, "nativewind-v4-good"), join(root, "apps/mobile"), { recursive: true });
  write(root, "apps/mobile/src/theme.ts", "export const theme = {};\n");
  write(root, "apps/mobile/node_modules/tamagui/package.json", { version: "1.0.0" });
  const stack = detectStack(root); assert.equal(stack.kind, "mixed"); assert.ok(stack.styling.tokenFiles.includes("apps/mobile/src/theme.ts")); assert.ok(stack.styling.secondSystems.includes("tamagui"));
  const native = temp(); write(native, "ios/Scene.swift", "// fixture\n"); assert.equal(detectStack(native).kind, "native-other");
  const web = temp(); write(web, "index.html", "<!doctype html>\n"); assert.equal(detectStack(web).kind, "web-static");
  const next = temp(); cpSync(join(fixtures, "next"), next, { recursive: true }); write(next, "pages/_app.tsx", "// fixture\n"); assert.equal(detectStack(next).next.router, "both");
});
test("v5 valid config and declared RTL flags", () => {
  const root = temp(); cpSync(join(fixtures, "nativewind-v5-bad"), root, { recursive: true });
  write(root, "babel.config.js", "module.exports={presets:['babel-preset-expo']};\n"); write(root, "metro.config.js", "module.exports=withNativewind({});\n"); write(root, "global.css", '@import "nativewind/theme";\n');
  write(root, "android/app/src/main/AndroidManifest.xml", '<manifest android:supportsRtl="false"/>'); write(root, "ios/App/Info.plist", "<key>RCTSupportsRTL</key><true/>");
  const stack = detectStack(root); assert.ok(!stack.compat.some((c) => c.id === "nativewind-config-mismatch")); assert.equal(stack.rn.rtlSupportDeclared.android, false); assert.equal(stack.rn.rtlSupportDeclared.ios, true);
  assert.ok(stack.compat.some((c) => c.id === "unverified-pair" && c.certainty === "lead"));
});
test("JS Expo config literals preserve plugins and options without evaluating expressions", () => {
  const root = temp(); write(root, "app.config.ts", `throw new Error('never execute');
export default { newArchEnabled: false, platforms: ['android', 'ios'],
  android: {package: 'com.example.static'}, ios: {bundleIdentifier: 'com.example.ios'},
  plugins: ['expo-font', ['expo-localization', {supportsRTL:false, forcesRTL:true,
    supportedLocales: {android:['ar', 'en'], ios:['ar']}}]], userInterfaceStyle:'dark' };`);
  const result = readExpoConfig(root); assert.equal(result.parsed, "regex"); assert.equal(result.newArchEnabled, false); assert.equal(result.android.package, "com.example.static"); assert.deepEqual(result.plugins[1][1].supportedLocales.android, ["ar", "en"]);
  assert.equal(configLiteral("platforms: getPlatforms(),", "platforms"), null); assert.equal(configLiteral("platforms: ['android', ...extra],", "platforms"), null); assert.equal(configLiteral("newArchEnabled: true && enabled,", "newArchEnabled"), null);
  write(root, "package.json", { dependencies: { expo: "58.0.0", "react-native": "0.89.0", "expo-localization": "58.0.5" } });
  const stack = detectStack(root); assert.equal(stack.expo.localization.supportsRTL, false); assert.equal(stack.expo.localization.forcesRTL, true); assert.deepEqual(stack.expo.localization.supportedLocales.ios, ["ar"]);
});
test("mobile probes are read-only, parse overrides, and do not claim runtime capabilities", () => {
  const calls = [];
  const run = (path, args) => {
    calls.push([path, ...args]); const command = args.join(" ");
    const stdout = command === "devices -l" ? "List of devices attached\nemulator-5554 device model:Pixel\nphone unauthorized\nold offline\n" : command.endsWith("ro.kernel.qemu") ? "1" : command.endsWith("ro.product.model") ? "Pixel" : command.endsWith("ro.build.version.sdk") ? "35" : command.endsWith("wm size") ? "Physical size: 1080x2400\nOverride size: 720x1600" : command.endsWith("wm density") ? "Physical density: 420\nOverride density: 320" : "fixture-version";
    return { ok: true, stdout };
  };
  const tools = detectMobileTools({ env: {}, os: "linux", find: (name) => name === "adb" ? "/fake/adb" : null, run, probe: true });
  assert.equal(tools.devices[0].size, "720x1600"); assert.equal(tools.devices[0].density, 320); assert.equal(tools.devices[0].kind, "emulator"); assert.equal(tools.devices[0].capabilities.testIdAsResourceId, "unknown"); assert.match(tools.devices[1].fix, /accept/);
  assert.ok(calls.every((call) => !/\b(?:start|install|set|put|reboot|uninstall)\b/.test(call.join(" "))));
});
test("mobile discovery handles tool failures, offline npx, simulators and device selection", () => {
  const calls = [];
  const run = (path, args, env) => { calls.push({ path, args, env }); return { ok: true, stdout: args[0] === "devices" ? "a device\nb device\n" : args[0] === "-list-avds" ? "Small\nLarge" : "1" }; };
  const options = { env: {}, os: "darwin", find: (name) => name === "agent-device" ? null : `/fake/${name}`, run, probe: true };
  const all = detectMobileTools(options); assert.equal(all.probe.status, "SKIPPED"); assert.ok(!calls.some((call) => call.args.includes("settings"))); assert.deepEqual(all.emulator.avds, ["Small", "Large"]); assert.ok(all.simctl); assert.ok(all.agentDevice);
  assert.equal(calls.find((call) => call.args.includes("--no-install")).env.npm_config_offline, "true");
  calls.length = 0; const selected = detectMobileTools({ ...options, serial: "b" }); assert.ok(!selected.devices[0].capabilities); assert.ok(selected.devices[1].capabilities); assert.ok(calls.filter((call) => call.args.includes("settings")).every((call) => call.args[1] === "b"));
  const unavailable = detectMobileTools({ ...options, serial: "missing" }); assert.equal(unavailable.probe.status, "SKIPPED");
  const failed = detectMobileTools({ env: {}, find: (name) => name === "adb" ? "/fake/adb" : null, run: () => ({ ok: false, stdout: "", reason: "probe failed" }) }); assert.equal(failed.adb.reason, "probe failed"); assert.deepEqual(failed.devices, []);
});
test("only --online queries npm; package versions remain unchanged", () => {
  let calls = 0; const options = { backend: () => ({ backend: "none" }), mobile: () => ({ adb: null, devices: [] }), run: () => { calls++; return { ok: true, stdout: '{"latest":"fixture-tag"}' }; } };
  collectDoctor(join(fixtures, "next"), options); assert.equal(calls, 0);
  const result = collectDoctor(join(fixtures, "next"), { ...options, online: true });
  assert.ok(calls > 0); assert.equal(result.stack.next.version, "16.0.0"); assert.equal(result.stack.packages.find((p) => p.name === "next").latestKnown.latest, "fixture-tag");
});
test("doctor CLI JSON and usage exit codes", () => {
  const out = join(temp(), "doctor.json");
  const result = spawnSync(process.execPath, [cli, "doctor", "--root", join(fixtures, "nativewind-v4-good"), "--out", out, "--json"], { encoding: "utf8", timeout: 30000 });
  assert.equal(result.status, 0, result.stderr); const env = JSON.parse(result.stdout); assert.deepEqual(validate(env, loadSchema("doctor")), []); assert.equal(env.stack.kind, "expo");
  assert.equal(spawnSync(process.execPath, [cli, "doctor", "extra"], { encoding: "utf8" }).status, 2);
});

// P0-9: the Expo / React Native ceiling comes from fact NW-06 data, not from constants in code.
test("P0-9: unverified-pair reads the NW-06 verifiedCeiling", async () => {
  const { pairCompat } = await import("../skills/provenia/scripts/lib/stack.mjs");
  const facts = JSON.parse(readFileSync(new URL("../skills/provenia/assets/data/nativewind-support.json", import.meta.url), "utf8"));
  const nw06 = facts.facts.find((f) => f.id === "NW-06");
  assert.ok(nw06.verifiedCeiling?.expo && nw06.verifiedCeiling?.["react-native"] && nw06.verifiedCeiling?.source);
  const inside = pairCompat(nw06, { nativewind: "4.2.7", expo: "57.0.22", "react-native": "0.86.3" });
  assert.equal(inside, null);
  const mine = pairCompat(nw06, { nativewind: "4.2.7", expo: "58.1.2", "react-native": "0.89.0" });
  assert.equal(mine.id, "unverified-pair"); assert.equal(mine.certainty, "lead");
  assert.ok(pairCompat(nw06, { nativewind: "9.9.9", expo: "57.0.0", "react-native": "0.86.0" }), "unknown NativeWind stays unverified");
  const moved = { ...nw06, verifiedCeiling: { ...nw06.verifiedCeiling, expo: "58.1.3", "react-native": "0.89.0" } };
  assert.equal(pairCompat(moved, { nativewind: "4.2.7", expo: "58.1.2", "react-native": "0.89.0" }), null, "a data change alone moves the boundary");
  assert.doesNotMatch(readFileSync(new URL("../skills/provenia/scripts/lib/stack.mjs", import.meta.url), "utf8"), /> 57|> 86/);
});
