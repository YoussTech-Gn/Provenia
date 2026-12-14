// Synthetic adb driver and screenshot. Device-shaped replies use sanitized fixtures.
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { encodePng } from "../../skills/provenia/scripts/lib/png.mjs";

const mode = process.env.PROVENIA_TEST_MODE;
const stateFile = process.env.PROVENIA_TEST_STATE;
const state = existsSync(stateFile) ? JSON.parse(readFileSync(stateFile, "utf8")) : { font: "1.15", night: "auto", dumps: 0 };
const [serialFlag, serial, command, ...args] = process.argv.slice(2);
const print = (value) => console.log(value);
function shell() {
  const key = args.join(" ");
  if (mode === "locale-help-error") {
    const fixture = JSON.parse(readFileSync(new URL("../fixtures/android/locale-api37.json", import.meta.url), "utf8"));
    if (key === "getprop ro.build.version.sdk") return print(fixture.apiLevel);
    if (key === "cmd locale help" || key === "cmd locale get-app-locales com.example.fixture") {
      const reply = key === "cmd locale help" ? fixture.help : fixture.get;
      process.exitCode = reply.status;
      return print(reply.stdout);
    }
  }
  const values = {
    "getprop ro.build.version.sdk": "32", "getprop ro.product.model": "synthetic",
    "getprop ro.build.fingerprint": "synthetic/fixture", "getprop persist.sys.locale": "en-US",
    "wm size": "Physical size: 200x160", "wm density": "Physical density: 160",
    "which uiautomator": "/system/bin/uiautomator", "which screencap": "/system/bin/screencap",
    "dumpsys package com.example.fixture": "  versionName=1.0",
    "dumpsys window": "InsetsSource: type=statusBars frame=[0,0][200,20] visible=true\nInsetsSource: type=navigationBars frame=[0,140][200,160] visible=true",
    "cmd locale help": "No locale service", "settings get global debug.force_rtl": "0",
    "settings get system font_scale": state.font, "cmd uimode night": "Night mode: " + state.night,
  };
  if (key in values) return print(values[key]);
  if (key.startsWith("settings put system font_scale ")) {
    if (mode !== "restore-fail" || args[4] !== "1.15") state.font = args[4];
    if (mode === "setting-error" && args[4] !== "1.15") {
      process.exitCode = 1;
      console.error("synthetic failure after writing font scale");
    }
    return;
  }
  if (key.startsWith("cmd uimode night ")) { state.night = args[3]; return; }
  if (key.startsWith("am start ")) return print("Status: ok");
  if (key.startsWith("uiautomator dump ")) { state.dumps++; return print("UI hierchary dumped"); }
  process.exitCode = 1;
  console.error("unsupported synthetic command " + key);
}
if (serialFlag === "version") print("Android Debug Bridge synthetic");
else if (serialFlag === "devices") {
  const devices = mode === "no-device" ? "" : "emulator-5554 device model:synthetic";
  print("List of devices attached\n" + devices + (mode === "multiple" ? "\nemulator-5556 device model:synthetic" : ""));
} else if (serialFlag === "-s" && /^emulator-555[46]$/.test(serial) && command === "shell") shell();
else if (command === "exec-out" && args[0] === "cat") {
  let xml = readFileSync(new URL("../fixtures/android/tree.xml", import.meta.url), "utf8");
  if (mode === "unstable") xml = xml.replace("close", "close " + state.dumps);
  if (Number(state.font) > 1) xml = xml.replaceAll("[70,90]", "[76,96]");
  process.stdout.write(xml);
} else if (command === "exec-out" && args[0] === "screencap") {
  const width = 200, height = 160;
  const data = Buffer.alloc(width * height * 4, 255);
  for (let y = 54; y < 65; y++) {
    for (let x = 20; x < 47; x++) data.fill(0, (y * width + x) * 4, (y * width + x) * 4 + 3);
  }
  process.stdout.write(encodePng({ width, height, data }));
} else {
  process.exitCode = 1;
  console.error("unsupported synthetic adb invocation");
}
writeFileSync(stateFile, JSON.stringify(state));
