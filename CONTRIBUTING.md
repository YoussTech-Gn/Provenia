# Contributing to Provenia

You can contribute by fixing a tool, improving the instructions, reporting a problem or sharing what happened when you used the skill. A useful contribution explains the problem and makes the result easier to check.

Participation follows the [Code of Conduct](CODE_OF_CONDUCT.md). Report security concerns privately using [Security](SECURITY.md).

## Report a problem or suggest an improvement

Choose the form that fits:

- [Bug report](https://github.com/YoussTech-Gn/Provenia/issues/new?template=bug_report.yml): something did not work as expected.
- [Feature request](https://github.com/YoussTech-Gn/Provenia/issues/new?template=feature_request.yml): a capability or instruction could be improved.
- [Show what you built](https://github.com/YoussTech-Gn/Provenia/issues/new?template=showcase.yml): share a real result and what you learned.

For a bug, include the Provenia version from the `SKILL.md` title, the assistant you used, what you asked it to do, and what happened. Add steps to reproduce the problem and any relevant check output. For tool failures, include your operating system and Node.js version.

Remove secrets, personal information and private project details. Distinguish what you observed from what you think caused it. A short, reproducible example is more useful than a large conversation dump.

## Find the right place to change

The reusable skill lives in `skills/provenia/`. Its entry file loads detailed references as needed; scripts and data support the checks.

| What you want to change | Where it belongs |
|---|---|
| The entry workflow or routing | `skills/provenia/SKILL.md` |
| Detailed design or verification guidance | `skills/provenia/references/` |
| Command behavior | `skills/provenia/scripts/` |
| Rule definitions, schemas, templates or support data | `skills/provenia/assets/` |
| The introduction or installation instructions | `README.md` or `docs/INSTALL.md` |
| A reusable example brief | `examples/` |

Requests for one product belong in that product's brief. Change the shared skill when the improvement should apply across projects. Keep it independent of any required assistant vendor, model or API.

Preserve the distinction between measured facts, design decisions and unresolved values. Keep examples as prompts. Screenshots, measurements and check results must come from an actual run; include how they were produced. Do not add invented testimonials, usage figures or benchmark claims.

## Prepare a pull request

1. Create a branch from `Master` and keep the change focused on one problem.
2. Make the change in the source file that owns it. For scripts, use Node.js 22+ built-ins and the existing shared modules; add no runtime dependencies.
3. For a behavior change, add or update a relevant test or fixture. For instructions, explain what an assistant should do differently and review a representative task.
4. Run the checks below, then describe the change, its reason and the results in the pull request. Report any failed or unavailable checks with their reasons.

Installation paths and assistant-specific commands belong in `docs/INSTALL.md`. Keep the skill's frontmatter valid and preserve the shared motion values under `C2. Motion`. The [repository instructions](AGENTS.md) explain these contracts in detail.

## Check your change

From the repository root, run:

```sh
git diff --check
node tools/check_repo.mjs
node --test "tests/**/*.test.mjs"
```

If you changed a source used by a generated document, rebuild the affected output before checking:

```sh
node tools/gen_rule_docs.mjs
node tools/build_portable.mjs
```

Do not hand-edit `portable/PROVENIA.md` or `skills/provenia/references/rule-catalog.md`. Keep changes to generated files tied to their source changes.

Review documentation links and examples too. A code read or a hypothetical walkthrough is not a browser or device test. State which checks actually ran; an unavailable check stays skipped.

## Versions and license

Documentation-only changes do not need an instruction version bump. For design-policy changes, coordinate the release version with the maintainer and keep the skill title, frontmatter version, changelog, citation metadata and generated portable header aligned.

Contributions use the project's [MIT license](LICENSE). Keep existing attribution and credits when changing material derived from other projects.
