import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, cpSync, readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import { initialConfig } from "../skills/provenia/scripts/cmd/init.mjs";
import { validate, loadSchema } from "../skills/provenia/scripts/lib/schema.mjs";
const cli = fileURLToPath(new URL("../skills/provenia/scripts/provenia.mjs", import.meta.url));
const fixture = fileURLToPath(new URL("./fixtures/rn/nativewind-v4-good/", import.meta.url));
const temp = () => mkdtempSync(join(tmpdir(), "provenia-init-"));
const invoke = (root, ...args) => spawnSync(process.execPath, [cli, "init", "--root", root, ...args], { encoding: "utf8" });
test("init creates schema-valid files, detects scope and RTL, records masters without changing them", () => {
  const root = temp(); cpSync(fixture, root, { recursive: true });
  mkdirSync(join(root, "app")); writeFileSync(join(root, "app/home.tsx"), "// hitSlop is present\n");
  mkdirSync(join(root, ".interface-design")); writeFileSync(join(root, ".interface-design/system.md"), "user master\n"); writeFileSync(join(root, "DESIGN.md"), "design master\n");
  const result = invoke(root, "--tier", "full", "--locales", "en,ar-SN", "--json"); assert.equal(result.status, 0, result.stderr);
  const config = JSON.parse(readFileSync(join(root, ".provenia/config.json"), "utf8")); assert.deepEqual(validate(config, loadSchema("config")), []);
  assert.equal(config.rtl, true); assert.deepEqual(config.surfaces, ["android", "ios", "rn-web"]); assert.equal(config.mobile.package, "com.example.fixture"); assert.equal(config.mobile.styling, "nativewind"); assert.equal(config.mobile.usesHitSlop, true); assert.deepEqual(config.mobile.sourceGlobs, ["app/**"]);
  assert.deepEqual(config.existingMasters, ["DESIGN.md", ".interface-design/system.md"]); assert.equal(readFileSync(join(root, "DESIGN.md"), "utf8"), "design master\n");
  assert.equal(readFileSync(join(root, ".provenia/.gitignore"), "utf8"), "runs/\n"); assert.ok(existsSync(join(root, ".provenia/record.md")));
  assert.deepEqual(validate(JSON.parse(readFileSync(join(root, ".provenia/proof.json"), "utf8")), loadSchema("proof")), []);
  assert.deepEqual(JSON.parse(readFileSync(join(root, ".provenia/refs.json"), "utf8")).refs, []);
});
test("init refuses existing files before writing anything, including --force-config", () => {
  const root = temp(); mkdirSync(join(root, ".provenia")); writeFileSync(join(root, ".provenia/proof.json"), "user-owned\n");
  const result = invoke(root); assert.equal(result.status, 2); assert.ok(!existsSync(join(root, ".provenia/config.json"))); assert.equal(readFileSync(join(root, ".provenia/proof.json"), "utf8"), "user-owned\n");
  const fresh = temp(); assert.equal(invoke(fresh).status, 0); const before = readFileSync(join(fresh, ".provenia/config.json"), "utf8"); assert.equal(invoke(fresh, "--force-config", "--tier", "full").status, 2); assert.equal(readFileSync(join(fresh, ".provenia/config.json"), "utf8"), before);
});
test("init respects Expo platform narrowing, unknown app IDs and invalid options", () => {
  const root = temp(); cpSync(fixture, root, { recursive: true }); writeFileSync(join(root, "app.json"), JSON.stringify({ expo: { platforms: ["android"] } }));
  const config = initialConfig(root); assert.deepEqual(config.surfaces, ["android"]); assert.deepEqual(config.mobile.platforms, ["android"]); assert.ok(!("package" in config.mobile));
  assert.equal(invoke(temp(), "--tier", "wrong").status, 2); assert.equal(invoke(temp(), "--locales", "").status, 2); assert.equal(invoke(temp(), "--locales", "not_a_locale").status, 2);
  assert.deepEqual(initialConfig(temp()).surfaces, ["web"]);
});
