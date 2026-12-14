import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import { decodePng } from "../skills/provenia/scripts/lib/png.mjs";
import { sha256 } from "../skills/provenia/scripts/lib/hash.mjs";
import { CLONE_THRESHOLD, cloneSimilarity, referenceCloneCheck } from "../skills/provenia/scripts/lib/render/clone.mjs";

const repo = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const cli = join(repo, "skills/provenia/scripts/provenia.mjs");
const pair = (name) => decodePng(readFileSync(join(repo, "tests/fixtures/clone", `${name}.png`)));
const temporary = (t) => {
  const dir = mkdtempSync(join(tmpdir(), "provenia-clone-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
};

test("identical image FAILs the clone guard", () => {
  const check = referenceCloneCheck(pair("identical-a"), pair("identical-b"), { refId: "R1", width: 160 });
  assert.equal(check.id, "render-reference-clone");
  assert.equal(check.status, "FAIL");
  assert.equal(check.blocking, false);
  assert.equal(check.certainty, "lead");
  assert.ok(check.evidence.similarity > CLONE_THRESHOLD);
});

test("unrelated layout PASSes the clone guard", () => {
  const check = referenceCloneCheck(pair("unrelated-a"), pair("unrelated-b"), { refId: "R1", width: 160 });
  assert.equal(check.status, "PASS");
  assert.equal(check.blocking, false);
  assert.equal(check.certainty, "lead");
  assert.ok(check.evidence.similarity <= CLONE_THRESHOLD);
});

test("threshold sits between the unrelated score and the recoloured score", () => {
  const unrelated = cloneSimilarity(pair("unrelated-a"), pair("unrelated-b")).similarity;
  const recolour = cloneSimilarity(pair("recolour-a"), pair("recolour-b")).similarity;
  assert.ok(unrelated < recolour, `unrelated ${unrelated} is not below recolour ${recolour}`);
  assert.ok(unrelated < CLONE_THRESHOLD && CLONE_THRESHOLD < recolour, `threshold ${CLONE_THRESHOLD} is not between ${unrelated} and ${recolour}`);
  const check = referenceCloneCheck(pair("recolour-a"), pair("recolour-b"), { refId: "R1", width: 160 });
  assert.equal(check.status, "FAIL");
  assert.equal(check.certainty, "lead");
  assert.equal(check.blocking, false);
});

test("missing reference is a usage error", () => {
  const dir = mkdtempSync(join(tmpdir(), "provenia-clone-missing-"));
  try {
    const page = join(repo, "tests/fixtures/web/overflow-320");
    const result = spawnSync(process.execPath, [cli, "render", page, "--compare-ref", "missing-ref", "--root", dir, "--backend", "none"], { encoding: "utf8" });
    assert.equal(result.status, 2, result.stderr);
    assert.match(result.stderr, /missing-ref/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("WEB_RENDER.md records the measured scores with the threshold between its neighbours", () => {
  const doc = readFileSync(join(repo, "docs/WEB_RENDER.md"), "utf8");
  const scores = Object.fromEntries(["identical", "recolour", "unrelated"].map((name) => [name, cloneSimilarity(pair(`${name}-a`), pair(`${name}-b`)).similarity]));
  for (const [name, score] of Object.entries(scores)) assert.ok(doc.includes(`${name} similarity=${score}`), name);
  assert.ok(doc.includes(`${CLONE_THRESHOLD}, between the unrelated score ${scores.unrelated} and the recoloured score ${scores.recolour}`));
});

test("no browser skips the clone check when the reference exists", (t) => {
  const root = temporary(t);
  const png = readFileSync(join(repo, "tests/fixtures/clone/identical-a.png"));
  mkdirSync(join(root, ".provenia"), { recursive: true });
  mkdirSync(join(root, "refs"), { recursive: true });
  writeFileSync(join(root, "refs/ref.png"), png);
  writeFileSync(join(root, ".provenia/refs.json"), JSON.stringify({
    refs: [{ id: "R1", path: "refs/ref.png", sha256: sha256(png), pixelSize: { width: 160, height: 120 }, rights: null }],
  }));
  const out = join(root, "out");
  const page = join(repo, "tests/fixtures/web/overflow-320");
  const result = spawnSync(process.execPath, [cli, "render", page, "--compare-ref", "R1", "--root", root, "--backend", "none", "--out", out, "--json"], { encoding: "utf8" });
  assert.equal(result.status, 3, result.stderr);
  const env = JSON.parse(result.stdout);
  const check = env.checks.find((item) => item.id === "render-reference-clone");
  assert.ok(check, "clone check missing");
  assert.equal(check.status, "SKIPPED");
  assert.equal(check.reason, "no-browser");
});
