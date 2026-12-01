# Agents in this repository

Provenia is the file [`skills/provenia/SKILL.md`](skills/provenia/SKILL.md). Instruction version: 3.2.

Read that file from the title through the final checklist before you design, redesign, or audit an interface. Follow the copy in the file. A summary of it is not a substitute.

## When the task is design work

1. Read `skills/provenia/SKILL.md` completely.
2. Stay inside the scope you were given. A critique ends in the audit. Build screens when the task asks you to build them.
3. Keep the product's features, permissions, and business logic. Record task facts in the conversation or the design record.
4. Give each design value a class the skill defines: MEASURED, INFERRED, DERIVED, DESIGNED, or UNKNOWN.
5. Leave UNKNOWN values unimplemented.
6. Report every check as PASS, FAIL, SKIPPED, or NOT_APPLICABLE. Count a rendered review, including the 320 CSS px pass for responsive web, only after you have inspected that render.
7. State readiness the way the skill states it: VERIFIED_FOR_REVIEW, UNVERIFIED_DRAFT, or BLOCKED.

The authoritative file in this repository is `skills/provenia/SKILL.md`. Downstream projects copy that same file into their own skill directory. Paths are in the README. Do not create a second workflow for one client.

## When the task is a change to this repository

- Host-specific paths and commands belong in `README.md`, not in the skill.
- A design-policy change updates `skills/provenia/SKILL.md`, the version label, and `CHANGELOG.md` together.
- Docs, issue templates, and examples can change with an `[Unreleased]` changelog note when the workflow itself is unchanged.
- Files in `examples/` stay prompts. Do not add sample screenshots, invented numbers, or made-up audit output.
- The license stays MIT, copyright YoussTech, unless the maintainer changes `LICENSE`.
- Community expectations are in `CONTRIBUTING.md`, `CODE_OF_CONDUCT.md`, and `SECURITY.md`.

## Discoverability files

- `README.md` tells a person how to load the skill.
- `llms.txt` lists the same entry points for an agent that fetches a short index.
- `docs/SHARING.md` is copy for the maintainer to post. It is not part of the design workflow.
