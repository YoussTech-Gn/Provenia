// provenia lint. See references/scripts.md and assets/rules/rules.json.
import { parseArgs } from "../lib/args.mjs";
import { execute } from "../lib/lint/engine.mjs";

export async function main(argv) {
  const { flags, positionals } = parseArgs(argv, {
    config: { type: "string" },
    changed: { type: "boolean", default: false },
    since: { type: "string" },
    baseline: { type: "string" },
    "write-baseline": { type: "boolean", default: false },
    format: { type: "string" },
    rules: { type: "string" },
    rtl: { type: "string" },
    platform: { type: "string" },
    profile: { type: "string" },
    root: { type: "string" },
  });
  return execute(argv, flags, positionals);
}
