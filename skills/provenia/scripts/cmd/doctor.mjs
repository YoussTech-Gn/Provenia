import { accessSync, constants, existsSync } from "node:fs";
import { join, resolve, dirname } from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { json } from "../lib/project-files.mjs";
import { parseArgs, UsageError } from "../lib/args.mjs";
import { createEnvelope, writeEnvelope } from "../lib/envelope.mjs";
import { stableStringify } from "../lib/hash.mjs";
import { loadSchema, validate } from "../lib/schema.mjs";
import { resolveBackend } from "../lib/browser.mjs";
import { detectStack } from "../lib/stack.mjs";
import { detectMobileTools, executable, runTool } from "../lib/mobile-tools.mjs";

function writable(root) {
  let path = join(root, ".provenia");
  while (!existsSync(path) && dirname(path) !== path) path = dirname(path);
  try { accessSync(path, constants.W_OK); return true; } catch { return false; }
}
export function collectDoctor(root, { argv = [], backend = resolveBackend, mobile = detectMobileTools, now, online = false, serial, probe = false, run = runTool } = {}) {
  const stack = detectStack(root), resolution = backend("auto", { cwd: root });
  if (online) {
    const npm = executable("npm");
    for (const pkg of stack.packages.filter((item) => item.source !== "absent")) {
      const response = npm && run(npm, ["view", pkg.name, "dist-tags", "--json"]);
      if (response?.ok) { try { pkg.latestKnown = JSON.parse(response.stdout); } catch { pkg.latestKnown = null; } }
      else pkg.latestKnown = null;
    }
  }
  let playwrightVersion = null;
  if (resolution.backend === "playwright") {
    for (const directory of [root, dirname(fileURLToPath(import.meta.url))]) for (const name of ["playwright", "playwright-core"]) {
      try { playwrightVersion ??= json(createRequire(join(directory, "__resolve.cjs")).resolve(`${name}/package.json`))?.version ?? null; } catch { /* Optional package metadata unavailable. */ }
    }
  }
  const web = { backend: resolution.backend, chromePath: resolution.executablePath ?? null, playwright: playwrightVersion,
    reason: resolution.backend === "none" ? "No existing browser backend resolved." : "Resolved only; no browser launched.", install: "npm install --save-dev playwright && npx playwright install chromium" };
  const env = createEnvelope({ tool: "doctor", target: root, argv, now, backend: web.backend,
    limits: ["Stack detection reads files; JavaScript/TypeScript configuration is not executed.", "swapInRtl is a source-code inference; native runtime behavior was not measured.", "No browser, emulator or app was launched; no tools were installed."],
    extra: { node: process.versions.node, os: process.platform, web, stack, mobileTools: mobile({ serial, probe }), writable: writable(root) } });
  if (probe) env.limits.push("Device probing checks read-only tool availability only. Runtime RTL swap, testID mapping and safe-area insets need an instrumented app and remain unknown.");
  const errors = validate(env, loadSchema("doctor"));
  if (errors.length) throw new Error(`invalid doctor envelope: ${errors.join("; ")}`);
  return env;
}
export async function main(argv) {
  const { flags, positionals } = parseArgs(argv, { root: { type: "string" }, serial: { type: "string" }, "probe-device": { type: "boolean" }, online: { type: "boolean" } });
  if (positionals.length) throw new UsageError("doctor accepts flags only");
  const root = resolve(flags.root ?? process.cwd());
  if (!existsSync(root)) throw new UsageError(`root does not exist: ${root}`);
  const env = collectDoctor(root, { argv, serial: flags.serial, probe: flags["probe-device"], online: flags.online });
  writeEnvelope(env, { out: flags.out, root, file: "doctor.json" });
  if (flags.json) process.stdout.write(stableStringify(env) + "\n");
  else if (!flags.quiet) {
    const { stack, mobileTools } = env;
    process.stdout.write(`node: ${env.node} · ${env.os}\nweb: ${env.web.backend} · ${env.web.reason}\ninstall: ${env.web.install}\nwritable .provenia: ${env.writable}\n`);
    process.stdout.write(`stack: ${stack.kind}${stack.expo ? ` SDK ${stack.expo.sdk}` : ""}${stack.rn ? ` · react-native ${stack.rn.version}` : ""} · ${stack.styling.system}${stack.styling.major ? ` ${stack.styling.major}` : ""}${stack.styling.engine ? ` (engine ${stack.styling.engine})` : ""}${stack.rn ? ` · swapInRtl ${stack.rn.swapInRtl} (inferred)` : ""}\n`);
    for (const finding of stack.compat) process.stdout.write(`warn: ${finding.id} (${finding.certainty}) · ${finding.detail}\n`);
    process.stdout.write(`android: ${mobileTools.devices.length} devices (${mobileTools.devices.map((d) => `${d.model ?? d.serial} ${d.kind ?? d.state}${d.apiLevel ? ` API ${d.apiLevel}` : ""}`).join(", ")})\n`);
  }
  return 0;
}
