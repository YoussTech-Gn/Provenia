# Changelog

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and version numbers follow [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

The skill file title carries the version; this changelog records each release.

Git history starts on 2026-12-01 with two commits: `dd9ddec` (usage guide) and `6b4e090` (the skill file). No earlier release, and no 3.0 or 3.1 text, is stored in this repository.

## [Unreleased]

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
