# Integrations

Provenia works alone. When other tools are installed, use them as evidence producers or as how-to guides, and keep Provenia's ownership of identity, evidence classes and the delivery state.

## Family

- **Kinetia** (motion): detailed motion implementation and verification (interruption, springs, Reanimated, reduced-motion and RTL probes). Kinetia reads the shared numbers in SKILL.md `## C2. Motion`; do not change them without updating Kinetia. The two tools exchange JSON files only (contract `motion-evidence/1`), never code:
  - `provenia motion --from <kinetia-report.json>` imports `kinetia interrupt_probe`, `analyze_recording` or `slop_check` output. Each check becomes `motion-<id>` (underscores to hyphens) with its status unchanged, `certainty: lead`, never blocking, `reverifiable: false`. Kinetia's own `VERIFIED/PARTIAL/NOT_TESTED` words are never mapped to a delivery state.
  - Pass the animated source files with `--source`; editing them makes the imported evidence stale.
  - Gate rule G21 uses it only when `config.motion.required` is true: web needs `motion-reduced-motion` and `motion-interruption` PASS (plus `motion-direction` with RTL); Android needs `motion-still-runs` and `motion-capture-adequate` PASS from a recording. Missing or failing caps that surface at `UNVERIFIED_DRAFT`, never `BLOCKED`, and the gate line ends with `motion=PASS|FAIL|NOT_TESTED`. When not required, the report lists the checks for review only.
- **Lumeni** (UX audit): whole-journey usability and accessibility review of a running product. Provenia audits contrast, targets and focus for its own output; Lumeni reviews journeys. Both use the same JSON envelope keys. `assets/rules/family-map.json` pairs each Provenia lint rule that checks the same condition as a Lumeni rule (read from Lumeni `docs/CONTRACTS.md` at `c0f1ff9`, repository `YoussTech-Gn/lumeni-ux`). `lint --profile visual-only` runs only the visual rules (unmapped token, anti-slop and NativeWind rules, `opt-*`, `mobile-continuous-corners`) and leaves accessibility, RTL and other mobile findings to Lumeni, which owns them when both run; without Lumeni, the default `full` profile still runs every rule.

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

`gate --hook claude` and `gate --hook cursor` are output adapters. They are off unless you copy a snippet into your own settings. Provenia does not write Claude settings, Cursor settings, or `.cursor/`.

Both read JSON from stdin. When the gate state is not `VERIFIED_FOR_REVIEW`, the adapter asks the agent to continue and includes the first three fixes plus the `PROVENIA GATE:` line. There is no output, and the exit code is 0, when `.provenia/` is missing, when the tier is `spec-only`, or when the state is already `VERIFIED_FOR_REVIEW`.

Claude Code: copy `assets/hooks/claude-settings.json` into your Claude settings and replace `<skill>` with the installed skill path. The shape is a `Stop` command hook. `Stop` takes no matcher. The snippet sets the command timeout to 600 seconds, which is the default. If stdin has `stop_hook_active: true`, the adapter exits without blocking, because Claude is already continuing from an earlier block. Blocking prints `{"decision":"block","reason":"…"}` and exits 0. Claude Code itself stops honouring a stop hook after 8 consecutive blocks (`CLAUDE_CODE_STOP_HOOK_BLOCK_CAP` changes that cap).

Cursor: copy `assets/hooks/cursor-hooks.json` to `.cursor/hooks.json` yourself. The file requires `"version": 1`. The `stop` command prints `{"followup_message":"…"}`. Stdin carries `loop_count`, which starts at 0. The adapter sends no follow-up when `loop_count` is 5 or more, matching the default `loop_limit` of 5. This contract was read from `https://cursor.com/docs/hooks` on 2026-12-14.
