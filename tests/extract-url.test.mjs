import { test } from "node:test";
import assert from "node:assert/strict";
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import { sha256 } from "../skills/provenia/scripts/lib/hash.mjs";
import { validate, loadSchema } from "../skills/provenia/scripts/lib/schema.mjs";
import { resolveBackend } from "../skills/provenia/scripts/lib/browser.mjs";
import { EXTRACT_CHECKS } from "../skills/provenia/scripts/cmd/extract-url.mjs";

const repo = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const cli = join(repo, "skills/provenia/scripts/provenia.mjs");
const run = (target, dir, ...args) => spawnSync(process.execPath, [cli, "extract-url", target, "--out", dir, "--json", ...args], { cwd: repo, encoding: "utf8", timeout: 120000 });

test("no browser writes a web envelope with the extract check skipped", () => {
  const dir = mkdtempSync(join(tmpdir(), "provenia-extract-"));
  try {
    const result = run("https://example.com/app?q=1#section", dir, "--backend", "none");
    assert.equal(result.status, 3, result.stderr);
    const env = JSON.parse(result.stdout);
    assert.deepEqual(validate(env, loadSchema("envelope")), []);
    assert.equal(env.tool, "provenia extract-url");
    assert.equal(env.surface, "web");
    assert.equal(env.target, "https://example.com/app");
    assert.deepEqual(env.checks.map((check) => check.id), [...EXTRACT_CHECKS]);
    assert.ok(env.checks.every((check) => check.status === "SKIPPED" && check.reason === "no-browser"));
    assert.deepEqual(env.measurements, []);
    assert.deepEqual(JSON.parse(readFileSync(join(dir, "extract-url.json"), "utf8")), env);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("extract-url refuses a URL that carries credentials", () => {
  const dir = mkdtempSync(join(tmpdir(), "provenia-extract-"));
  try {
    const result = run("https://user:secret@example.com/wallet", dir, "--backend", "none");
    assert.equal(result.status, 2, result.stderr);
    assert.match(result.stderr, /credential/i);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("real browser: computed styles are MEASURED on web and the snapshot is hashed", { timeout: 120000 }, (t) => {
  if (resolveBackend().backend === "none") { t.skip("no-browser: Chrome/Chromium/Edge or existing Playwright browser required"); return; }
  const dir = mkdtempSync(join(tmpdir(), "provenia-extract-"));
  const root = mkdtempSync(join(tmpdir(), "provenia-extract-root-"));
  t.after(() => { rmSync(dir, { recursive: true, force: true }); rmSync(root, { recursive: true, force: true }); });
  mkdirSync(join(root, ".provenia"));
  const refs = "{\n  \"refs\": []\n}\n";
  writeFileSync(join(root, ".provenia/refs.json"), refs);
  cpSync(join(repo, "tests/fixtures/web/extract-styles"), join(root, "page"), { recursive: true });
  const result = run(join(root, "page"), dir, "--root", root, "--breakpoints", "off");
  assert.equal(result.status, 0, result.stderr);
  const env = JSON.parse(result.stdout);
  assert.deepEqual(validate(env, loadSchema("envelope")), []);
  assert.equal(env.tool, "provenia extract-url");
  assert.equal(env.surface, "web");
  assert.ok(env.measurements.length > 0);
  assert.ok(env.measurements.every((item) => item.class === "MEASURED" && item.surface === "web"));
  for (const kind of ["color", "font-family", "font-size", "line-height", "spacing", "radius"]) {
    assert.ok(env.measurements.some((item) => item.kind === kind), kind);
  }
  assert.equal(env.checks.find((check) => check.id === "extract-computed-styles").status, "PASS");
  assert.equal(env.run.inputs.length, 1);
  const snapshot = readFileSync(resolve(root, env.run.inputs[0].path));
  assert.equal(env.run.inputs[0].sha256, sha256(snapshot));
  assert.equal(readFileSync(join(root, ".provenia/refs.json"), "utf8"), refs);
});
