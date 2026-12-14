import { parseArgs, UsageError } from "../lib/args.mjs";
import { createEnvelope, addCheck, addMeasurement, exitCodeFor } from "../lib/envelope.mjs";
import { composite, contrastRatio, parseColor, toHex } from "../lib/color.mjs";
import { emit, readInput, usageOperation } from "../lib/measurement-io.mjs";

export function measureContrast(foreground, background, { over = [], large = false } = {}) {
  const fg = parseColor(foreground), layers = [background, ...over].map(parseColor);
  let bg = layers.at(-1);
  for (let i = layers.length - 2; i >= 0; i--) bg = composite(layers[i], bg);
  if (bg[3] !== 1) throw new Error("backdrop required: provide an opaque background or --over base");
  const visible = composite(fg, bg), ratio = contrastRatio(visible, bg);
  return { foreground, background, over, resolved_foreground: toHex(visible), resolved_background: toHex(bg),
    ratio: Math.round(ratio * 100) / 100, ratio_exact: ratio, large_text: large,
    aa_text: ratio >= (large ? 3 : 4.5), aaa_text: ratio >= (large ? 4.5 : 7), aa_non_text: ratio >= 3,
    note: "Computed for this exact pair and backdrop chain. Large-text status is the caller's claim." };
}

export async function main(argv) {
  const { flags, positionals } = parseArgs(argv, {
    pairs: { type: "string" }, "pairs-file": { type: "string" }, over: { type: "string", multiple: true }, large: { type: "boolean", default: false }, scope: { type: "string" },
  });
  if (flags.pairs && flags["pairs-file"]) throw new UsageError("use --pairs or --pairs-file, not both");
  const file = flags.pairs ?? flags["pairs-file"];
  let pairs;
  if (file) {
    if (positionals.length) throw new UsageError("a pairs file cannot be combined with positional colors");
    const parsed = usageOperation(() => JSON.parse(readInput(file).toString("utf8")));
    pairs = Array.isArray(parsed) ? parsed : parsed?.pairs;
    if (!Array.isArray(pairs) || !pairs.length) throw new UsageError("pairs file must be a nonempty array or {pairs: [...]} of color pairs");
  } else {
    if (positionals.length !== 2) throw new UsageError("contrast needs foreground and background, or --pairs <file.json>");
    pairs = [positionals];
  }
  const results = pairs.map((pair) => {
    const fg = Array.isArray(pair) ? pair[0] : pair?.foreground ?? pair?.fg;
    const bg = Array.isArray(pair) ? pair[1] : pair?.background ?? pair?.bg;
    if (Array.isArray(pair) && pair.length !== 2) throw new UsageError("each pair array must contain exactly two colors");
    const large = pair?.large_text ?? pair?.large ?? flags.large, over = pair?.over ?? flags.over ?? [];
    if (typeof large !== "boolean" || !Array.isArray(over) || over.some((v) => typeof v !== "string")) throw new UsageError("pair large must be boolean and over must be an array of colors");
    return usageOperation(() => measureContrast(fg, bg, { large, over }));
  });
  if (flags.scope && !/^[a-z0-9][a-z0-9.-]*$/.test(flags.scope)) throw new UsageError("--scope must match ^[a-z0-9][a-z0-9.-]*$");
  const env = createEnvelope({ tool: "contrast", argv, surface: "none", inputs: file ? [file] : [], scope: flags.scope ?? null, extra: { results } });
  results.forEach((result, i) => {
    addMeasurement(env, { kind: "contrast", value: result.ratio, unit: "ratio", class: "MEASURED", ...result,
      method: "WCAG 2.x relative luminance after source-over sRGB compositing; thresholds use unrounded ratio" });
    addCheck(env, { id: `contrast-pair-${i + 1}`, status: result.aa_text ? "PASS" : "FAIL", blocking: false, evidence: result });
  });
  // The web adapter requires one check named "contrast"; it is the blocking aggregate of every pair.
  const failing = results.map((r, i) => ({ pair: i + 1, foreground: r.resolved_foreground, background: r.resolved_background, ratio: r.ratio, needs: r.large_text ? 3 : 4.5 })).filter((_, i) => !results[i].aa_text);
  addCheck(env, { id: "contrast", status: failing.length ? "FAIL" : "PASS", blocking: true, evidence: { pairs: results.length, failing },
    ...(failing.length ? { message: `${failing.length} of ${results.length} pair(s) below WCAG AA text contrast` } : {}) });
  const path = emit(env, { ...flags, quiet: true }, "contrast.json");
  if (!flags.json && !flags.quiet) {
    for (const r of results) {
      const need = r.large_text ? 3 : 4.5;
      process.stdout.write(`${r.resolved_foreground} on ${r.resolved_background}  ${r.ratio}:1  AA ${r.aa_text ? "PASS" : `FAIL (needs ${need})`}  AAA ${r.aaa_text ? "PASS" : "FAIL"}${r.large_text ? "  (large text)" : ""}\n`);
    }
    process.stdout.write(`contrast: ${failing.length ? "FAIL" : "PASS"} (${failing.length} of ${results.length} pairs failing)  ${path}\n`);
  }
  return exitCodeFor(env);
}
