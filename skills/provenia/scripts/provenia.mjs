#!/usr/bin/env node
// Provenia CLI router. Usage: node provenia.mjs <command> [options]
// Commands live in ./cmd/<command>.mjs and export `async function main(argv) -> exit code`.
import { existsSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { dirname, join } from "node:path";
import { VERSION } from "./lib/envelope.mjs";

const here = dirname(fileURLToPath(import.meta.url));
export const COMMANDS = {
  doctor: "Report Node, browser and device tools, and detect the project stack",
  init: "Create .provenia/ in the project",
  ref: "Register a reference (ref add <path|url> --id R1)",
  contrast: "WCAG contrast of colour pairs",
  "measure-image": "Measure colour, area share and rhythm in a reference image",
  "extract-url": "Computed colours, fonts, sizes, line heights, spacing and radii from a URL or file",
  render: "Browser audit (--target web or rn-web) or Android adb audit (--target android; synthetic integration tests)",
  lint: "Static token, RTL, anti-slop, accessibility, motion and React Native rules",
  gate: "Decide the delivery state from the proof ledger and run artifacts",
  report: "Write .provenia/report.md",
  motion: "Import a Kinetia motion report as gate evidence (--from report.json)",
};

function usage() {
  const rows = Object.entries(COMMANDS).map(([c, d]) => `  ${c.padEnd(14)} ${d}${existsSync(join(here, "cmd", `${c}.mjs`)) ? "" : " (not in this build)"}`);
  return `provenia ${VERSION}\nusage: node provenia.mjs <command> [options]\n\n${rows.join("\n")}\n`;
}

export async function run(argv) {
  const major = Number(process.versions.node.split(".")[0]);
  if (major < 22) { process.stderr.write("Node 22+ required\n"); return 2; }
  const [command, ...rest] = argv;
  if (!command || command === "--help" || command === "help") { process.stdout.write(usage()); return command ? 0 : 2; }
  if (command === "--version") { process.stdout.write(`${VERSION}\n`); return 0; }
  if (!(command in COMMANDS)) { process.stderr.write(`unknown command: ${command}\n${usage()}`); return 2; }
  const file = join(here, "cmd", `${command}.mjs`);
  if (!existsSync(file)) {
    process.stderr.write(`provenia ${command}: not shipped in this build (${VERSION}). Do this step by hand as references/scripts.md describes and mark its checks SKIPPED.\n`);
    return 2;
  }
  try {
    const mod = await import(pathToFileURL(file).href);
    return await mod.main(rest);
  } catch (err) {
    if (err?.usage) { process.stderr.write(`${err.message}\n`); return 2; }
    process.stderr.write(`${err?.stack ?? err}\n`);
    return 4;
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  process.exitCode = await run(process.argv.slice(2));
}
