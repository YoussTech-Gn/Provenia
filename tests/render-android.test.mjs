import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { chmodSync, copyFileSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { makeProjects } from "./fixtures/projects/make-projects.mjs";
import { loadProject } from "../skills/provenia/scripts/lib/project.mjs";
import { evaluate } from "../skills/provenia/scripts/lib/gate.mjs";
import { makeReverifier } from "../skills/provenia/scripts/cmd/gate.mjs";
import { validate, loadSchema } from "../skills/provenia/scripts/lib/schema.mjs";

const cli = fileURLToPath(new URL("../skills/provenia/scripts/provenia.mjs", import.meta.url));
const android = (t, mode, ...flags) => {
  const dir = mkdtempSync(join(tmpdir(), "provenia-adb-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  makeProjects(dir);
  const root = join(dir, "mobile-verified"), state = join(dir, "state.json");
  rmSync(join(root, ".provenia/native/n1/render-android.json"));
  if (mode !== "missing-adb") {
    copyFileSync(new URL("./helpers/adb", import.meta.url), join(dir, "adb"));
    chmodSync(join(dir, "adb"), 0o755);
  }
  const env = { ...process.env, PATH: dir, ANDROID_HOME: "", ANDROID_SDK_ROOT: "",
    PROVENIA_TEST_NODE: process.execPath, PROVENIA_TEST_ADB: fileURLToPath(new URL("./helpers/fake-adb.mjs", import.meta.url)),
    PROVENIA_TEST_MODE: mode, PROVENIA_TEST_STATE: state };
  const result = spawnSync(process.execPath, [cli, "render", "--target", "android", "--root", root, "--json", ...flags],
    { encoding: "utf8", env, timeout: 45000 });
  assert.ok(result.stdout, result.stderr);
  return { result, root, state, env: JSON.parse(result.stdout) };
};
const posix = { skip: process.platform === "win32" ? "POSIX synthetic adb shim" : false };

test("iOS render is a usage error that names the scope decision", () => {
  const result = spawnSync(process.execPath, [cli, "render", "--target", "ios"], { encoding: "utf8" });
  assert.equal(result.status, 2);
  assert.match(result.stderr, /needs macOS \+ simctl; record a scope decision/);
});

test("synthetic Android capture verifies through the gate and replays offline", posix, (t) => {
  const { env, root, state, result } = android(t, "ok");
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(validate(env, loadSchema("envelope")), []);
  assert.equal(env.restore.ok, true);
  assert.equal(JSON.parse(readFileSync(state)).font, "1.15");
  const project = loadProject(root);
  const entry = project.envelopes.find((item) => item.env.surface === "android");
  assert.equal(entry.rel, `native/${env.run.id}/render-android.json`);
  assert.equal(evaluate(project).surfaces.android.state, "VERIFIED_FOR_REVIEW");
  const reverify = makeReverifier(project);
  assert.equal(reverify(entry).status, "same");
  const screen = entry.env.configs[0].screens[0];
  const tree = join(root, ".provenia", "native", env.run.id, screen.tree.path);
  const original = readFileSync(tree);
  writeFileSync(tree, Buffer.concat([original, Buffer.from("\n")]));
  assert.equal(reverify(entry).status, "different");
  assert.equal(evaluate(loadProject(root)).surfaces.android.state, "UNVERIFIED_DRAFT");
  rmSync(tree);
  assert.equal(reverify(entry).status, "different");
  writeFileSync(tree, original);
  screen.idle = false;
  assert.equal(reverify(entry).status, "different");
  assert.equal(evaluate(project, { reverify }).surfaces.android.state, "UNVERIFIED_DRAFT");
});

test("synthetic failed restore reports exact remedial command through G20", posix, (t) => {
  const { env, root } = android(t, "restore-fail");
  assert.equal(env.restore.ok, false);
  assert.match(evaluate(loadProject(root)).warnings.join("\n"), /G20 .*font_scale 1\.15/);
});

test("Android 37 can capture when locale help exits 255 but the locale read succeeds", posix, (t) => {
  const { env, result } = android(t, "locale-help-error");
  assert.equal(env.captureReason, undefined);
  assert.equal(result.status, 0, result.stderr);
  assert.ok(env.configs[0].screens[0].screenshot);
  assert.equal(env.restore.ok, true);
});

test("synthetic adb write error skips dependent checks and still restores the setting", posix, (t) => {
  const { env, state, result } = android(t, "setting-error");
  assert.equal(result.status, 3, result.stderr);
  assert.equal(env.restore.ok, true);
  assert.equal(JSON.parse(readFileSync(state)).font, "1.15");
  assert.ok(env.checks.every(({ status, reason }) => status === "SKIPPED" && reason === "font-scale-setting-unconfirmed"));
  assert.ok(env.deviceCommands.some(({ ok, stderr }) => !ok && stderr.includes("synthetic failure")));
});

test("an unstable synthetic hierarchy never yields a passing check", posix, (t) => {
  const { result, env } = android(t, "unstable");
  assert.equal(result.status, 3);
  assert.ok(env.configs.every((config) => config.screens.every((screen) => !screen.idle)));
  assert.ok(env.checks.length > 0 && env.checks.every((check) => check.status === "SKIPPED"));
  assert.equal(env.restore.ok, true);
});

for (const [mode, reason] of [["missing-adb", "no-adb"], ["no-device", "no-device"], ["multiple", "multiple-devices"]]) {
  test(`synthetic Android capability loss: ${mode}`, posix, (t) => {
    const { env, result, root } = android(t, mode);
    assert.equal(result.status, 3);
    assert.ok(env.checks.length > 0 && env.checks.every((check) => check.status === "SKIPPED" && check.reason === reason));
    assert.ok(loadProject(root).envelopes.some((entry) => entry.env.surface === "android"));
  });
}
