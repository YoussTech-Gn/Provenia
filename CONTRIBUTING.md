# Contributing

Provenia is one instruction file, [`skills/provenia/SKILL.md`](skills/provenia/SKILL.md), plus the docs around it. Thanks for taking care with both.

By participating you agree to the [Code of Conduct](CODE_OF_CONDUCT.md).

## Keep one skill file

The workflow lives in `skills/provenia/SKILL.md`. Host notes live in [`docs/INSTALL.md`](docs/INSTALL.md).

- A task you are designing (one product, one stack, one set of screens) changes the brief. It does not change the skill.
- A rule that every user of the file should follow is a change to `skills/provenia/SKILL.md`.
- Client install paths, commands, and directory names stay in `docs/INSTALL.md`. The skill file stays free of a required vendor, model, API, or install path.
- Leave the YAML frontmatter `name` and `description` valid. Agents use them to decide when to load the file.

When design policy changes, update the version label in the skill and add a matching entry to [`CHANGELOG.md`](CHANGELOG.md). A docs-only change can land under `[Unreleased]` without a new instruction version.

## Reports

Include the instruction version (printed in the SKILL.md title), the agent, what that agent could actually do, an anonymized brief, what you observed, and which checks ran. Separate a check that ran from a judgment you made by reading the instructions.

Use the forms:

- [Bug report](https://github.com/YoussTech-Gn/Provenia/issues/new?template=bug_report.yml)
- [Feature request](https://github.com/YoussTech-Gn/Provenia/issues/new?template=feature_request.yml)
- [Show what you built](https://github.com/YoussTech-Gn/Provenia/issues/new?template=showcase.yml)

Security reports go through [`SECURITY.md`](SECURITY.md), privately.

## Pull requests

1. Branch from `Master`.
2. Describe the behavior change in plain language.
3. If you edit the skill, quote the section you changed and say what an agent will do differently.
4. Update `docs/INSTALL.md` when a host path or command changes.
5. Keep examples as prompts. Do not add fabricated screenshots, metrics, quotes, or audit results.

## Docs and claims

Write what the skill requires and what git history shows. Leave out star counts, user counts, testimonials, benchmarks, and logos unless you are linking a live badge that reads them from GitHub.

## License

Contributions are under the [MIT license](LICENSE), copyright YoussTech, the same as the rest of the repository.
