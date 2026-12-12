import { accessSync, constants, existsSync } from "node:fs";
import { delimiter, join, extname } from "node:path";
import { spawnSync } from "node:child_process";

export function executable(name, env = process.env, os = process.platform) {
  const extensions = os === "win32" ? (env.PATHEXT ?? ".COM;.EXE;.BAT;.CMD").split(";") : [""];
  for (const dir of (env.PATH ?? "").split(delimiter).filter(Boolean)) {
    for (const extension of extname(name) ? [""] : extensions) {
      const path = join(dir.replace(/^"|"$/g, ""), name + extension.toLowerCase());
      try { accessSync(path, os === "win32" ? constants.F_OK : constants.X_OK); return path; } catch { /* Not executable here. */ }
    }
  }
  return null;
}
export function runTool(path, args, env = process.env) {
  // Windows npm shims are batch files. All their arguments come from our fixed
  // package allowlist or fixed --version flags, never project config or references.
  if (process.platform === "win32" && /\.(cmd|bat)$/i.test(path)) {
    if ([path, ...args].some((v) => /["\r\n&|<>^%!]/.test(v))) return { ok: false, stdout: "", reason: "unsafe batch argument" };
    args = ["/d", "/s", "/c", `""${path}" ${args.map((v) => `"${v}"`).join(" ")}"`];
    path = env.ComSpec ?? "cmd.exe";
  }
  const result = spawnSync(path, args, { encoding: "utf8", windowsHide: true, env, timeout: 5000, maxBuffer: 1024 * 1024 });
  return { ok: !result.error && result.status === 0, stdout: result.stdout?.trim() ?? "", reason: result.error?.message ?? result.stderr?.trim() ?? "" };
}
const override = (value) => { const lines = value.split(/\r?\n/); return (lines.find((line) => /Override/i.test(line)) ?? lines.find((line) => /Physical/i.test(line)) ?? value).split(":").at(-1).trim(); };

export function detectMobileTools({ env = process.env, os = process.platform, find = executable, run = runTool, serial, probe = false } = {}) {
  let adb = find("adb", env, os);
  for (const home of [env.ANDROID_HOME, env.ANDROID_SDK_ROOT]) {
    const path = home && join(home, "platform-tools", os === "win32" ? "adb.exe" : "adb");
    if (!adb && path && existsSync(path)) adb = path;
  }
  // Use the configured server; never start a device, emulator, or application.
  const adbEnv = { ...env, ADB_SERVER_SOCKET: env.ADB_SERVER_SOCKET ?? "tcp:localhost:5037" };
  const tool = (name, args) => { const path = find(name, env, os); if (!path) return null; const result = run(path, args, env); return { path, ...(result.ok ? { version: result.stdout } : { reason: result.reason || "probe failed" }) }; };
  const result = { adb: adb ? { path: adb, version: run(adb, ["version"], adbEnv).stdout } : null,
    androidCli: tool("android", ["--version"]), agentDevice: tool("agent-device", ["--version"]), emulator: null, simctl: null, devices: [] };
  const emulator = find("emulator", env, os);
  if (emulator) { const avds = run(emulator, ["-list-avds"], env); result.emulator = { path: emulator, avds: avds.stdout.split(/\r?\n/).filter(Boolean), ...(avds.ok ? {} : { reason: avds.reason }) }; }
  if (os === "darwin") { const xcrun = find("xcrun", env, os); if (xcrun) { const sims = run(xcrun, ["simctl", "list", "devices", "--json"], env); result.simctl = { path: xcrun, output: sims.stdout, ...(sims.ok ? {} : { reason: sims.reason }) }; } }
  if (!result.agentDevice) {
    const npx = find("npx", env, os);
    if (npx) { const response = run(npx, ["--no-install", "agent-device", "--version"], { ...env, npm_config_offline: "true", npm_config_yes: "false" }); if (response.ok) result.agentDevice = { path: npx, version: response.stdout, resolution: "npx --no-install (offline)" }; }
  }
  if (!adb) return result;
  const listing = run(adb, ["devices", "-l"], adbEnv);
  if (!listing.ok) { result.adb.reason = listing.reason || "device listing failed"; return result; }
  const attached = listing.stdout.split(/\r?\n/).filter((line) => /^\S+\s+device\b/.test(line)).length;
  for (const line of listing.stdout.split(/\r?\n/)) {
    const match = /^(\S+)\s+(device|unauthorized|offline)\b(.*)$/.exec(line);
    if (!match) continue;
    const [, id, state, info] = match;
    const device = { serial: id, state };
    if (state !== "device") device.fix = state === "unauthorized" ? "accept the USB debugging prompt on the phone" : "reconnect the device and check its USB debugging connection";
    else {
      const shell = (...args) => run(adb, ["-s", id, "shell", ...args], adbEnv);
      const read = (...args) => shell(...args).stdout;
      device.kind = id.startsWith("emulator-") || read("getprop", "ro.kernel.qemu") === "1" ? "emulator" : "physical";
      device.model = read("getprop", "ro.product.model") || /model:(\S+)/.exec(info)?.[1] || "unknown";
      const api = Number(read("getprop", "ro.build.version.sdk")); if (api > 0) device.apiLevel = api;
      const size = override(read("wm", "size")); if (/^\d+x\d+$/.test(size)) device.size = size;
      const density = Number(override(read("wm", "density"))); if (density > 0) device.density = density;
      if (probe && (serial === id || !serial && attached === 1)) {
        const capabilities = { settingsRead: shell("settings", "get", "system", "font_scale").ok, uiAutomatorAvailable: shell("which", "uiautomator").ok,
          screenshotAvailable: shell("which", "screencap").ok, testIdAsResourceId: "unknown", safeAreaInsets: "unknown" };
        device.capabilities = capabilities;
      }
    }
    result.devices.push(device);
  }
  if (probe && !serial && result.devices.filter((d) => d.state === "device").length > 1) {
    result.probe = { status: "SKIPPED", reason: "multiple-devices: select --serial" };
  } else if (probe && !result.devices.some((d) => d.state === "device" && (!serial || d.serial === serial))) result.probe = { status: "SKIPPED", reason: "selected device unavailable" };
  return result;
}
