// Capture actual commands and raw output. No result is synthesized.
// Run from the repository root: node tests/fixtures/rn/record-evidence.mjs
import { spawnSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve, join } from "node:path";
import { fileURLToPath } from "node:url";
const root = resolve(dirname(fileURLToPath(import.meta.url)), "../../..");
const evidence = join(root, "tests/fixtures/rn/evidence");
mkdirSync(evidence, { recursive: true });
const commands = [
  ["fixture-generation", ["tests/fixtures/rn/make-fixtures.mjs"]],
  ["tests", ["--test", "tests/**/*.test.mjs"]],
  ["check-repo", ["tools/check_repo.mjs"]],
  ["portable", ["tools/build_portable.mjs", "--check"]],
];
let failed = false;
for (const [name, args] of commands) {
  process.stdout.write(`running: node ${args.map((arg) => arg.includes("*") ? JSON.stringify(arg) : arg).join(" ")}\n`);
  const result = spawnSync(process.execPath, args, { cwd: root, encoding: "utf8", timeout: 240000, windowsHide: true });
  writeFileSync(join(evidence, `${name}.stdout.log`), result.stdout ?? "");
  writeFileSync(join(evidence, `${name}.stderr.log`), (result.stderr ?? "") + (result.error ? `\n${result.error.message}\n` : ""));
  writeFileSync(join(evidence, `${name}.command.json`), JSON.stringify({ command: "node", args, exitCode: result.status, signal: result.signal }, null, 2) + "\n");
  process.stdout.write(`${name}: exit ${result.status}\n`);
  if (result.status !== 0) failed = true;
}
process.exitCode = failed ? 1 : 0;
