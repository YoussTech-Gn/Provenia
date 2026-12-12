import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { lintSources } from "../../skills/provenia/scripts/lib/lint/engine.mjs";
import { casesFor } from "./lint-cases.mjs";

const rules = JSON.parse(readFileSync(fileURLToPath(new URL("../../skills/provenia/assets/rules/rules.json", import.meta.url)), "utf8")).rules;

export function testCategory(category) {
  const mine = rules.filter((r) => r.category === category);
  assert.ok(mine.length > 0, category);
  for (const rule of mine) {
    test(`${rule.id} reports on its sample`, () => {
      const sample = casesFor(rule.id);
      const result = lintSources(sample.files, sample.opts);
      assert.ok(result.findings.some((f) => f.ruleId === rule.id), result.findings.map((f) => f.ruleId).join(","));
      for (const finding of result.findings) {
        assert.ok("factId" in finding);
        assert.equal(finding.certainty === "lead" && finding.blocking, false);
      }
    });
  }
}
