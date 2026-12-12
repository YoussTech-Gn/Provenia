// Long-form flag parsing shared by every command. Wraps node:util parseArgs.
// spec: { name: { type: "string"|"boolean", multiple?: boolean, default?: any } }
import { parseArgs as nodeParseArgs } from "node:util";

export class UsageError extends Error {
  constructor(message) { super(message); this.usage = true; }
}

export const COMMON = {
  out: { type: "string" },
  json: { type: "boolean", default: false },
  quiet: { type: "boolean", default: false },
};

export function parseArgs(argv, spec = {}, { allowPositionals = true } = {}) {
  const options = { ...COMMON, ...spec };
  for (const [name, o] of Object.entries(options)) {
    if (name.length < 2) throw new Error(`flags are long-form only: --${name}`);
    if (!["string", "boolean"].includes(o.type)) throw new Error(`bad flag type for --${name}`);
  }
  try {
    const { values, positionals } = nodeParseArgs({ args: argv, options, allowPositionals, strict: true });
    return { flags: values, positionals };
  } catch (err) {
    throw new UsageError(err.message);
  }
}

// "a=1,2,3,4" -> { name: "a", values: [1,2,3,4] }
export function parseNamedNumbers(text, count) {
  const m = /^([A-Za-z0-9_.-]+)=([-0-9.,]+)$/.exec(text ?? "");
  if (!m) throw new UsageError(`expected name=n1,n2,... got "${text}"`);
  const values = m[2].split(",").map(Number);
  if (values.some((v) => !Number.isFinite(v)) || (count && values.length !== count)) throw new UsageError(`expected ${count} numbers in "${text}"`);
  return { name: m[1], values };
}

export const parseList = (text) => (text ? text.split(",").map((s) => s.trim()).filter(Boolean) : []);
