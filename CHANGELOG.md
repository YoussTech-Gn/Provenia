# Changelog

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and version numbers follow [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

The skill file title carries the version; this changelog records each release.

Git history starts on 2026-12-01 with two commits: `dd9ddec` (usage guide) and `6b4e090` (the skill file). No earlier release, and no 3.0 or 3.1 text, is stored in this repository.

## [Unreleased]

### Added

- `extract-url` reads computed colours, font families, sizes, line heights, spacing and radii from a URL or local file. Measurements are `MEASURED` on surface `web`. The saved HTML snapshot is the hashed input. The command does not register a reference, and it does not follow credentials in a URL. No browser skips the check with `no-browser`.
- `render --compare-ref <id>` compares the viewport at the reference width with the PNG from `ref add`. `render-reference-clone` is a non-blocking lead (`FAIL`) when similarity exceeds 0.61; the threshold comes from three synthetic pairs, and real light pages also score above it. That threshold sits between the synthetic unrelated score 0.4136253419952606 and the recoloured score 0.8053098590642039 (`node tests/fixtures/clone/make-pairs.mjs`).
- `gate --hook claude` and `gate --hook cursor` are optional stop-hook adapters. They stay off unless you copy `assets/hooks/claude-settings.json` or `assets/hooks/cursor-hooks.json` yourself. They do not write user settings.
- Eval scenarios E7 (`evals/04-arabic-wallet-expo.md`) and E8 (`evals/05-rnweb-honesty.md`) are pass criteria only. They were not run.

### Removed

- Development notes that are not for people who use the skill: `docs/CORE_MEASUREMENT.md` and `docs/DOCTOR_INIT_REF.md` (task notes for `measure-image`, `contrast`, `doctor`, `init` and `ref`; the command table in `references/scripts.md` is the user-facing description) and `docs/upstream/kinetia-contract-provenia-4.patch` (an unapplied change proposed to another repository).

### Changed

- The default branch is `main` (renamed from `Master`). Install commands, raw links, `llms.txt`, the CI trigger and the contributing guide use `main`. The manual install command in `docs/INSTALL.md` also names the archive folder `Provenia-Design-main`, which follows the repository name; the old `Provenia-Master` name no longer matched.

## [4.1.0] - 2026-12-14

Bug fixes from real use, native Android evidence, Expo Web evidence, Kinetia motion import and optical-craft lint rules. The evidence classes, gate states and `## C2. Motion` numbers are unchanged.

### Fixed

- `gate` counts only the newest run per producer (tool, surface, target, `run.scope`, device); older runs are listed as superseded in `gate.json` and `report.md` instead of blocking forever.
- `contrast` writes the aggregate `contrast` check the web surface requires, prints one line per pair, and accepts `--scope`.
- G6 ledger coverage reads the token objects `lint` really emits; tokens carry a `ledgerId` that satisfies the proof schema.
- `rtl-rn-directional-icon` checks each icon element and its wrappers, reports the usage line, and knows Ionicons `chevron-forward/back`.
- Inline `style={{…}}` findings report their real line and column.
- NativeWind `text-left`/`text-right` follow fact NW-04: new lead rule `nw-text-align-physical`; `nw-text-start-unsupported` covers only `text-start`/`text-end`.
- `render-font-fallback` accepts metric-compatible substitutes (Arimo, Tinos, Liberation, Carlito, Caladea) and skips text with no author font.
- `render-arabic-typography` measures `line-height: normal` instead of skipping it.
- The NativeWind Expo / React Native ceiling is data in fact NW-06 (`verifiedCeiling`), not constants in code.
- `portable/PROVENIA.md` has a single `## C2. Motion` heading (checked by `check_repo`).

### Added

- `provenia motion --from <kinetia-report.json>` and gate rule G21 (`config.motion`), contract `motion-evidence/1` with Kinetia.
- CI workflow (`.github/workflows/ci.yml`).
- Lead rule `opt-tabular-nums-missing`: a literal price, numeric table cell, or live counter/timer without tabular figures.
- Lead rule `mobile-continuous-corners`: a literal React Native radius of 16 or more without `borderCurve: 'continuous'`, skipping capsules and circles. NativeWind scale classes are not treated as known radii; only `rounded-[Npx]` is.
- Lead rule `opt-dark-elevation-flat`: in a dark token context, `surface`/`bg` elevated, raised, overlay, 1 or 2 colours that are not lighter than the base. Other names are ignored.
- Lead rules `opt-concentric-radius-drift` and `opt-heading-wrap-balance`, only when the radii and padding, or the heading's own styles, are literals in the same file.
- `assets/rules/family-map.json` pairs Provenia lint rules with Lumeni rules that check the same condition. `lint --profile visual-only` runs the unmapped token, anti-slop and NativeWind rules plus the `opt-*` rules and `mobile-continuous-corners`. The default profile remains `full`. Mapped against Lumeni 5.1.0 (`YoussTech-Gn/lumeni-ux` at `c0f1ff9`), including `a11y-paste-blocked` ↔ `web:paste-blocked`.
- `render --target android`: captures configured deep-linked screens through `adb` (baseline, dark, font scales, RTL), saves UI trees and screenshots with SHA-256, restores and reads back every device setting, and computes native checks from the saved files so `gate --reverify` replays them offline. Exercised on a physical Android phone (API 37); Arabic and RTL capture on a device has not been run.
- `render --target rn-web`: renders an Expo Web build or URL on its own surface; gate rule G19 keeps Android at `UNVERIFIED_DRAFT` when this is the only evidence.
- `docs/research/2026-12-facts-4.1.md`: hook, NativeWind/Expo/React Native and adb facts, each marked VERIFIED, REPORTED or NOT FOUND.

### Changed

- Native checks allow 1 dp (at least 2 px) of rounding when comparing positions; native text contrast between 3:1 and 4.5:1 is `SKIPPED` (`text-size-unknown`) because the UI tree carries no text size.
- `extract-url`, the clone guard (`render --compare-ref`) and the Claude Code / Cursor gate hooks did not make 4.1.0; they stay planned.

## [4.0.0] - 2026-12-12

Provenia 4 ("Provenia 2.0"): the skill now ships commands that measure, lint, render and gate, so a delivery claim can be checked instead of trusted. The v3.3 rules, evidence classes and delivery states keep their meaning; see `docs/MIGRATION_3_TO_4.md`.

### Added

- `provenia.mjs` router (Node.js 22+, no dependencies) and the commands `contrast`, `measure-image`, `doctor`, `init`, `ref add`, `lint` (77 rules), `render --target web`, `gate` and `report`.
- Shared contracts: one JSON envelope for every command, JSON schemas for envelope, config, proof, gate and doctor, and an adapter registry for web and React Native.
- `gate`: rules G1–G20 with per-surface states, waivers, freshness by input hash and `--reverify`; prints `PROVENIA GATE: …` and exits 0 / 10 / 11.
- `report`: writes `.provenia/report.md`.
- `render --target web`: multi-width audit with screenshots and SHA-256, RTL checks, Chrome, Edge or Chromium through CDP, or Playwright when installed.
- React Native, Expo and NativeWind pack, Arabic and RTL rules AR-01 to AR-22, and version-keyed facts in `assets/data/nativewind-support.json`.
- Lean `SKILL.md` with references loaded on demand, and a generated portable single file.

### Changed

- The web browser render moves into 4.0.0. `rn-web`, URL extraction, the clone guard, the Android device adapter and hooks ship in 4.1.
- `scripts/wcag_contrast.py` is deprecated in favour of `contrast`; it still works.


## [4.0.0-alpha.1] - 2026-12-12

First pre-release of Provenia 4 ("Provenia 2.0"). Structure and references only; the Node.js scripts arrive in 4.0.0-alpha.2. No rule changed meaning; see `docs/MIGRATION_3_TO_4.md`.

### Changed

- `SKILL.md` is now a short entry file (body about 1,200 words, down from 5,700): non-negotiables, capability and tier start, pipeline at a glance, routing table, the shared `## C2. Motion` numbers, gate and delivery, failure conditions. The description now names web and mobile (React Native, Expo, NativeWind).
- The v3.3 text moved word for word into `references/` (foundation, pipeline, visual craft, motion, UX and production, verification, delivery). Three sentences that only made sense for a single file were removed; the migration doc lists them.
- Install instructions in the README copy the `skills/provenia` folder; chat tools use `portable/PROVENIA.md`.

### Added

- `references/web.md` (Next.js, widths from the project's own breakpoints, Tailwind logical utilities), `references/mobile-rn-expo.md` (stack detection, adopt before build, token bridge, drift bands, native idioms, 16 mobile tells, device verification protocol), `references/mobile-native.md` (SwiftUI, Compose, Flutter; reference only), `references/arabic-rtl.md` (rules AR-01…AR-22 for web and React Native), `references/scripts.md`, `references/integrations.md`, `references/sources.md`.
- `assets/rules/rules.json` (77 lint rules, implementation in alpha.2) and the generated `references/rule-catalog.md`.
- `assets/data/nativewind-support.json` (verified NativeWind, React Native and Expo facts, each with evidence and read date) and `assets/data/mobile-tells.json`.
- `portable/PROVENIA.md`, generated by `tools/build_portable.mjs`.
- `tools/check_repo.mjs`: 17 repository checks (budgets, links, version sync, generated files, credits, Kinetia contract phrases, migration coverage, support data, attribution).
- `docs/MIGRATION_3_TO_4.md` and `docs/upstream/kinetia-contract-provenia-4.patch` (proposed Kinetia doc change; not applied).
- `references/motion.md` carries the Kinetia pointer from the unmerged `kinetia-pointer` branch.

## [3.3.1] - 2026-12-12

### Added

- `CREDITS.md` and `docs/sources.json`: the projects whose ideas shaped Provenia, with licence, commit and what each idea is used for. No code, prose or data was copied.
- `docs/RESEARCH_LOG.md`: sources read for the 4.0 design, with commits and read dates, and the verified NativeWind, React Native and Expo facts.
- `docs/DECISIONS.md`: maintainer decisions for the 4.0 work.
- Skill frontmatter: `license: MIT` and `metadata` (`version`, `author`, `homepage`).

### Changed

- `C2. Motion`: the two candidate curves are now attributed to Emil Kowalski's emil-design-eng skill and to their Ceaser / Penner lineage instead of "the brief". Values, timing bands and sibling offsets are unchanged (Kinetia contract still passes).
- `C1`: attribution for the surface-mode names (Impeccable) and the anti-default list (Anthropic frontend-design, Impeccable).
- `A3`: attribution for the single-signature idea (interface-design).
- This changelog no longer says the skill file is labeled v3.2.

## [3.3.0] - 2026-12-02

### Added

- Scope tiers in `SKILL.md` (Lite, Spec-only, Full) so bounded tasks do not carry the full paperwork. Honesty rules apply in every tier.
- Arabic and RTL depth in `C3`: Arabic type choice, line height, digits, connected letters, and icon mirroring.
- Illustrated proof-table rows, a contrast formula, and a sample audit report in Part D. All are marked hypothetical.
- Non-trigger sentence in the skill `description`.
- Optional `skills/provenia/scripts/wcag_contrast.py` (standard library only). The skill does not require it.
- `evals/`: three scenarios and a trigger list. Inputs and criteria only; no results are stored.

### Changed

- `AGENTS.md` keeps the maintenance rules and adds a design-work section. The version now lives in the `SKILL.md` title, this file, and `CITATION.cff`.

## [3.2.0] - 2026-12-01

### Added

- Portable skill instructions, version 3.2, in `skills/provenia/SKILL.md` (commit `6b4e090`).
- Usage guide for loading that same file in any agent that can follow Markdown (commit `dd9ddec`).
- MIT license, copyright YoussTech.
- Community files: contributing guide, code of conduct, security policy, citation metadata, issue forms, and a pull request template.
- Example task prompts under `examples/`. Prompts only.
- `AGENTS.md` and `llms.txt` for agents that discover a repository from a file.
- Ready-to-post sharing copy and a GitHub settings checklist in `docs/SHARING.md`.

The skill text and the usage guide are the two commits above. The license, community files, examples, and sharing copy are the public packaging of the same 3.2.0 publication. They are not inside commit `6b4e090`. The link below points at that skill commit. Create the GitHub tag `v3.2.0` on the `Master` commit you intend to publish. Steps are in `docs/SHARING.md`.

[3.2.0]: https://github.com/YoussTech-Gn/Provenia/commit/6b4e09090e4574bb3c7d71446092ef18771f5235
