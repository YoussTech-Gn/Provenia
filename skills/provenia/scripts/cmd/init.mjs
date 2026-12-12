import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { parseArgs, parseList, UsageError } from "../lib/args.mjs";
import { SKILL_DIR, createEnvelope, writeEnvelope } from "../lib/envelope.mjs";
import { stableStringify } from "../lib/hash.mjs";
import { validate, loadSchema } from "../lib/schema.mjs";
import { detectStack } from "../lib/stack.mjs";
import { files, text, json } from "../lib/project-files.mjs";

export function initialConfig(root, { tier = "lite", locales = ["en"] } = {}) {
  const config = json(join(SKILL_DIR, "assets/templates/config.json")), stack = detectStack(root), paths = files(root);
  config.tier = tier; config.locales = locales;
  config.rtl = locales.some((locale) => ["ar", "fa", "he", "ur", "ps", "ckb", "dv", "yi"].includes(locale.split("-")[0]));
  const native = Boolean(stack.rn), platforms = (stack.expo?.platforms ?? ["android", "ios"]).filter((p) => ["android", "ios"].includes(p));
  config.surfaces = native ? [...platforms, ...(stack.kind === "mixed" ? ["web"] : []), ...(stack.expo?.platforms.includes("web") || stack.packages.some((p) => p.name === "react-native-web" && p.source !== "absent") ? ["rn-web"] : [])] : ["web"];
  if (stack.kind === "native-other") config.surfaces = [...(paths.some((p) => /\.(?:kt)$|(?:^|\/)build\.gradle(?:\.kts)?$|(?:^|\/)pubspec\.yaml$/.test(p)) ? ["android"] : []), ...(paths.some((p) => /\.swift$|(?:^|\/)pubspec\.yaml$/.test(p)) ? ["ios"] : [])];
  config.existingMasters = ["DESIGN.md", "PRODUCT.md", ".interface-design/system.md"].filter((p) => existsSync(join(root, p)));
  config.tokens.files = stack.styling.tokenFiles.length ? stack.styling.tokenFiles : config.tokens.files;
  if (native) {
    const scopes = [...new Set(stack.packages.filter((p) => p.name === "react-native" && p.source !== "absent").map((p) => p.project && p.project !== "." ? p.project + "/" : ""))];
    config.mobile = { styling: ["nativewind", "stylesheet"].includes(stack.styling.system) ? stack.styling.system : "other", platforms,
      sourceGlobs: scopes.flatMap((prefix) => ["app/**", "src/**", "components/**"].filter((p) => paths.some((path) => path.startsWith(prefix + p.slice(0, -2)))).map((p) => prefix + p)),
      fontScales: [1, 1.3, 2], screens: [], rnWebUrl: null,
      usesHitSlop: paths.some((path) => /\.(?:[cm]?[jt]sx?)$/.test(path) && /\bhitSlop\b/.test(text(join(root, path)))) };
    if (stack.expo?.package) config.mobile.package = stack.expo.package;
  }
  const errors = validate(config, loadSchema("config"));
  if (errors.length) throw new UsageError(errors.join("; "));
  return config;
}
export async function main(argv) {
  const { flags, positionals } = parseArgs(argv, { root: { type: "string" }, tier: { type: "string", default: "lite" }, locales: { type: "string", default: "en" }, "force-config": { type: "boolean" } });
  if (positionals.length) throw new UsageError("init accepts flags only");
  const root = resolve(flags.root ?? process.cwd()), dir = join(root, ".provenia");
  const config = initialConfig(root, { tier: flags.tier, locales: parseList(flags.locales) });
  const proof = { schema_version: "1.0", tier: config.tier, sources: [], entries: [], rtlComponents: [], waivers: [], blockers: [] };
  const content = { "config.json": stableStringify(config) + "\n", "refs.json": stableStringify({ schema_version: "1.0", refs: [] }) + "\n", "proof.json": stableStringify(proof) + "\n",
    "record.md": "# Design record\n\n## Intake\n\n## Observations\n\n## Rule sheet\n\n## Design language\n", ".gitignore": "runs/\n" };
  // The release task's never-overwrite rule takes precedence over the older
  // specification's --force-config exception. Refuse before writing any file.
  const existing = Object.keys(content).filter((name) => existsSync(join(dir, name)));
  if (existing.length) throw new UsageError(`refusing to overwrite .provenia/${existing.join(", ")} (including with --force-config)`);
  mkdirSync(dir, { recursive: true });
  for (const [name, value] of Object.entries(content)) writeFileSync(join(dir, name), value, { flag: "wx" });
  const env = createEnvelope({ tool: "init", argv, target: root, extra: { config, created: Object.keys(content) }, limits: config.mobile && !config.mobile.package ? ["App package identifier was not found; mobile.package is omitted because the shared schema requires a string."] : [] });
  writeEnvelope(env, { out: flags.out, root, file: "init.json" });
  if (flags.json) process.stdout.write(stableStringify(env) + "\n");
  else if (!flags.quiet) {
    process.stdout.write(`created: ${dir}\nsurfaces: ${config.surfaces.join(", ")}\nexistingMasters: ${config.existingMasters.join(", ") || "none"}\n`);
    if (config.mobile) for (const [key, value] of Object.entries(config.mobile)) process.stdout.write(`mobile.${key}: ${JSON.stringify(value)}\n`);
    for (const limit of env.limits) process.stdout.write(`limit: ${limit}\n`);
  }
  return 0;
}
