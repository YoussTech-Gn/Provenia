// Reproduce rendered fixture evidence with the installed browser, never install one.
import { spawnSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { resolveBackend } from "../skills/provenia/scripts/lib/browser.mjs";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const destination = "tests/fixtures/web/render-evidence";
const backend = resolveBackend();
const runs = [
  { name: "none", fixture: "overflow-320", flags: ["--backend", "none", "--rtl", "on"], expectedExit: 3 },
  { name: "overflow", fixture: "overflow-320", flags: ["--deterministic"], expectedExit: 1 },
  { name: "rtl-bad", fixture: "render-rtl-bad", flags: ["--deterministic", "--rtl", "on"], expectedExit: 1 },
  { name: "rtl-good", fixture: "render-rtl-good", flags: ["--deterministic", "--rtl", "on"], expectedExit: 0 },
];
const lines = [];
for (const run of runs) {
  if (run.name !== "none" && backend.backend === "none") {
    lines.push(`${run.name}: NOT_RUN (no-browser)`); continue;
  }
  const args = ["skills/provenia/scripts/provenia.mjs", "render", `tests/fixtures/web/${run.fixture}`, "--out", `${destination}/${run.name}`, "--json", ...run.flags];
  const result = spawnSync(process.execPath, args, { cwd: root, encoding: "utf8", timeout: 120000 });
  mkdirSync(join(root, destination, run.name), { recursive: true });
  writeFileSync(join(root, destination, run.name, "stdout.json"), result.stdout);
  writeFileSync(join(root, destination, run.name, "stderr.log"), result.stderr);
  lines.push(`node ${args.join(" ")}\nexit ${result.status}`);
  if (result.status !== run.expectedExit) {
    writeFileSync(join(root, destination, "commands.log"), lines.join("\n") + "\n");
    throw new Error(`${run.name}: expected exit ${run.expectedExit}, got ${result.status}\n${result.stderr}`);
  }
}
writeFileSync(join(root, destination, "commands.log"), lines.join("\n") + "\n");
console.log(lines.join("\n"));
