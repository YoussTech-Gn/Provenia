# Integrations

Provenia works alone. When other tools are installed, use them as evidence producers or as how-to guides, and keep Provenia's ownership of identity, evidence classes and the delivery state.

## Family

- **Kinetia** (motion): detailed motion implementation and verification (interruption, springs, Reanimated, reduced-motion and RTL probes). Kinetia reads the shared numbers in SKILL.md `## C2. Motion`; do not change them without updating Kinetia. The two tools exchange JSON files only (contract `motion-evidence/1`), never code:
  - `provenia motion --from <kinetia-report.json>` imports `kinetia interrupt_probe`, `analyze_recording` or `slop_check` output. Each check becomes `motion-<id>` (underscores to hyphens) with its status unchanged, `certainty: lead`, never blocking, `reverifiable: false`. Kinetia's own `VERIFIED/PARTIAL/NOT_TESTED` words are never mapped to a delivery state.
  - Pass the animated source files with `--source`; editing them makes the imported evidence stale.
  - Gate rule G21 uses it only when `config.motion.required` is true: web needs `motion-reduced-motion` and `motion-interruption` PASS (plus `motion-direction` with RTL); Android needs `motion-still-runs` and `motion-capture-adequate` PASS from a recording. Missing or failing caps that surface at `UNVERIFIED_DRAFT`, never `BLOCKED`, and the gate line ends with `motion=PASS|FAIL|NOT_TESTED`. When not required, the report lists the checks for review only.
- **Lumeni** (UX audit): whole-journey usability and accessibility review of a running product. Provenia audits contrast, targets and focus for its own output; Lumeni reviews journeys. Both use the same JSON envelope keys. `assets/rules/family-map.json` pairs each Provenia lint rule that checks the same condition as a Lumeni rule (read from Lumeni `docs/CONTRACTS.md` at `6961cd8`). `lint --profile visual-only` skips the mapped token, anti-slop and NativeWind rules so the two can run together without repeating those findings; without Lumeni, the default `full` profile still runs every rule.

## External evidence producers

A tool's output can support a MEASURED entry only when the project lists the tool in `config.externalProducers` and the output is saved with its command and hashes. External output cannot be re-verified by `gate --reverify`; it is reported as such. Native-surface evidence is accepted only from Provenia's own device render, never from an external tool.

Candidates: Impeccable (static design detector), extract-design-system (computed-style extraction), agent-browser (browser control), agent-device (iOS and Android accessibility-tree snapshots), Google's Android CLI (`android layout` UI-tree JSON), Expo MCP automation tools.

## Skills to defer to for API how-to

- Expo skills (expo-native-ui, expo-design-system, expo-ui): Expo APIs and native controls.
- Vercel react-native-skills and Callstack agent-skills: React Native idioms and performance.
- Vercel Web Interface Guidelines: web interface details.
- android/skills, flutter/skills, SwiftUI skills: native stacks (see `mobile-native.md`).

If such a skill disagrees with Provenia about evidence or verification, Provenia's rules apply; if it disagrees about an API, check the official documentation for the installed version.

## Optional hooks

Optional Claude Code and Cursor stop hooks that run `gate` are planned for 4.1. They will be installed only when the user asks; Provenia never requires them.
