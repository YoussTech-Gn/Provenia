import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
export const root = dirname(dirname(fileURLToPath(import.meta.url)));
export const expected = JSON.parse(readFileSync(join(root, "tests/fixtures/measurement-expected.json"), "utf8"));
export const png = (name) => join(root, "tests/fixtures/png", name);
export const temporary = () => mkdtempSync(join(tmpdir(), "provenia-measure-"));
export function cli(command, args = [], extra = {}) {
  const out = temporary();
  const result = spawnSync(process.execPath, [join(root, "skills/provenia/scripts/provenia.mjs"), command, ...args, "--out", out], { encoding: "utf8", ...extra });
  return { ...result, out, envelope: result.stdout?.trim().startsWith("{") ? JSON.parse(result.stdout) : undefined };
}
