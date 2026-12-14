import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { makeProjects } from "./fixtures/projects/make-projects.mjs";
import { runGate } from "../skills/provenia/scripts/cmd/gate.mjs";

const cli = fileURLToPath(new URL("../skills/provenia/scripts/provenia.mjs", import.meta.url));
const dir = mkdtempSync(join(tmpdir(), "prov-hook-"));
makeProjects(dir);

function hook(mode, project, input, root = join(dir, project)) {
  return spawnSync(process.execPath, [cli, "gate", "--root", root, "--hook", mode], {
    encoding: "utf8",
    input: input == null ? "" : JSON.stringify(input),
  });
}

function assertSilent(result) {
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stdout, "");
  assert.equal(result.stderr, "");
}

function assertContinues(mode, project) {
  const { out } = runGate(join(dir, project));
  assert.ok(out.fixes.length >= 1, "fixture should name at least one fix");
  const result = hook(mode, project, mode === "cursor" ? { loop_count: 0 } : { stop_hook_active: false });
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stderr, "");
  const payload = JSON.parse(result.stdout);
  const reason = mode === "claude" ? payload.reason : payload.followup_message;
  if (mode === "claude") assert.equal(payload.decision, "block");
  else assert.equal(payload.decision, undefined);
  assert.equal(typeof reason, "string");
  assert.ok(reason.length > 0);
  assert.ok(reason.includes(out.line), reason);
  for (const fix of out.fixes.slice(0, 3)) assert.ok(reason.includes(fix), fix);
  assert.equal(existsSync(join(dir, project, ".cursor/hooks.json")), false);
  assert.equal(existsSync(join(dir, project, ".claude/settings.json")), false);
}

test("claude and cursor ask an unverified project to continue", () => {
  assertContinues("claude", "unverified");
  assertContinues("cursor", "unverified");
});

test("claude and cursor stay silent when the project is verified", () => {
  assertSilent(hook("claude", "verified", {}));
  assertSilent(hook("cursor", "verified", { loop_count: 0 }));
});

test("claude loop guard does not block when stop_hook_active is true", () => {
  assertSilent(hook("claude", "unverified", { stop_hook_active: true }));
});

test("cursor loop guard does not follow up when loop_count is at the limit", () => {
  assertSilent(hook("cursor", "unverified", { loop_count: 5 }));
  const below = hook("cursor", "unverified", { loop_count: 4 });
  assert.equal(below.status, 0, below.stderr);
  assert.equal(typeof JSON.parse(below.stdout).followup_message, "string");
});

test("hooks stay silent without .provenia and on spec-only", () => {
  const empty = mkdtempSync(join(tmpdir(), "prov-hook-empty-"));
  try {
    for (const mode of ["claude", "cursor"]) {
      assertSilent(hook(mode, ".", {}, empty));
      assertSilent(hook(mode, "spec-only", {}));
    }
  } finally {
    rmSync(empty, { recursive: true, force: true });
  }
});
