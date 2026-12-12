// Shared only by the core measurement commands; existing shared APIs stay unchanged.
import { readFileSync } from "node:fs";
import { UsageError } from "./args.mjs";
import { writeEnvelope } from "./envelope.mjs";
import { stableStringify } from "./hash.mjs";
import { loadSchema, validate } from "./schema.mjs";

export function readInput(path) {
  try { return readFileSync(path); }
  catch (err) { if (["ENOENT", "EACCES", "EISDIR", "EPERM"].includes(err.code)) throw new UsageError(`cannot read input ${path}: ${err.code}`); throw err; }
}
export function usageOperation(fn) {
  try { return fn(); } catch (err) { throw new UsageError(err.message); }
}
export function emit(env, flags, file) {
  const errors = validate(env, loadSchema("envelope"));
  if (errors.length) throw new Error(`invalid measurement envelope: ${errors.join("; ")}`);
  const path = writeEnvelope(env, { out: flags.out, file });
  if (flags.json) process.stdout.write(stableStringify(env) + "\n");
  else if (!flags.quiet) process.stdout.write(`${env.tool}: ${env.measurements.length} measurements; ${path}\n`);
  return path;
}
