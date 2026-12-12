# Working on Provenia

## Scope and purpose

Provenia is the file [`skills/provenia/SKILL.md`](skills/provenia/SKILL.md). Read the instruction version from its title; do not rely on a number copied elsewhere.

These instructions cover two kinds of task. Read this file, [README.md](README.md), and `skills/provenia/SKILL.md` before changing the project.

Follow explicit user instructions and the host's higher-priority rules. Discover the current repository state before making changes; this document does not authorize unrelated publication, configuration changes, or merging other work.

## When the task is design work

1. Read `skills/provenia/SKILL.md` completely, from the title through the final checklist. A summary of it is not a substitute.
2. Stay inside the scope you were given. A critique ends in the audit. Build screens when the task asks you to build them.
3. Keep the product's features, permissions, and business logic.
4. Give each design value a class the skill defines: MEASURED, INFERRED, DERIVED, DESIGNED, or UNKNOWN. Leave UNKNOWN values unimplemented.
5. Report every check as PASS, FAIL, SKIPPED, or NOT_APPLICABLE. Count a rendered review, including the 320 CSS px pass for responsive web, only after you have inspected that render.
6. State readiness the way the skill states it: VERIFIED_FOR_REVIEW, UNVERIFIED_DRAFT, or BLOCKED.

Downstream projects copy the same `SKILL.md` into their own skill directory. Do not create a second workflow for one client.

## When the task is a change to this repository

When editing the skill, treat the workflow as the artifact being maintained; execute the design workflow only when the task is to apply Provenia to a product.

### File responsibilities

| File | Responsibility |
|---|---|
| `skills/provenia/SKILL.md` | Authoritative instructions an agent follows during a design task |
| `README.md` | Public introduction, quick start, installation examples, capabilities, and limitations |
| `AGENTS.md` | Instructions for agents using and maintaining this repository |
| `llms.txt` | Short index of entry points for an agent that fetches one file |
| `CHANGELOG.md`, `CITATION.cff` | Published version history and citation metadata |
| `examples/` | Example briefs (prompts only) |
| `docs/SHARING.md` | Draft posts for the maintainer. Not part of the design workflow |
| `CREDITS.md`, `docs/sources.json` | Credited ideas; the two must name the same projects. Add a line to both when an idea is adopted |
| `docs/RESEARCH_LOG.md`, `docs/DECISIONS.md` | Sources read (with commit and date) and maintainer decisions |
| `LICENSE`, `CONTRIBUTING.md`, `CODE_OF_CONDUCT.md`, `SECURITY.md` | Maintainer-owned community and legal files |

Keep design policy in SKILL.md and maintenance guidance here. Avoid duplicating the complete skill in documentation, client-specific rule files, or generated copies.

Agents that do not automatically discover AGENTS.md can read or import this file explicitly. Do not assume every client recognizes the filename or the same installation path.

### Preserve the portable core

- Keep SKILL.md self-contained. A user must be able to move it between instruction-following agents without rewriting its design process.
- Keep client commands, installation paths, and optional integrations in documentation or explicitly scoped integration files, not as core execution requirements.
- Do not require a particular model, provider, API key, shell, operating system, framework, browser engine, or delegation tool.
- Describe tools by capability: reading, editing, measuring, rendering, and checking. Adapt to available and authorized capabilities; never fabricate execution or verification.
- Keep the skill's YAML frontmatter minimal and standards-compatible. Preserve `name` and `description`; keep the name aligned with its parent skill directory. Change public identifiers only when the requested scope includes that change.
- Do not introduce a package manifest, installation script, server, or runtime dependency without a concrete task need. This repository currently has no application build or test runner.

### Preserve the design contract

- Retain Study → Extract → Synthesize → Apply and the intake/audit gates.
- Preserve product features and business behavior when the skill is applied.
- Keep MEASURED, INFERRED, DERIVED, DESIGNED, and UNKNOWN evidence distinct from PASS, FAIL, SKIPPED, and NOT_APPLICABLE check results.
- Preserve accessibility, responsive behavior, relevant states, RTL, reduced motion, original identity, and reference provenance requirements.
- Keep clarification limited to actual blockers. Do not add unconditional phase approvals or force a partial-delivery stop when full implementation is authorized.
- Do not weaken honest reporting to make a checklist pass. A static screenshot does not prove motion timing, authored font identity, or responsive behavior.

### Before editing

1. Inspect the current branch, changed files, and relevant open pull requests. Preserve user edits and concurrent work; do not merge or rewrite an unrelated pull request.
2. Identify whether the task changes the reusable workflow, user documentation, repository metadata, or an integration. Edit the corresponding source of truth.
3. Read any more-specific instructions affecting the files being changed.
4. Verify current client behavior against primary documentation before adding precise installation commands or compatibility claims. Label illustrative instructions and untested integrations honestly.

### Writing and changes

- Write repository documentation and skill instructions in English unless the user requests another language. Product UI language is determined by the user's brief.
- Use direct, actionable language. Prefer a clear rule with an exception over several contradictory absolute rules.
- Keep SKILL.md concise and aim to stay below 500 lines. Preserve the single-file requirement; do not silently split required instructions into companion files.
- Keep the public quick start short and copyable. Treat client-specific setup as optional examples, and retain a generic loading path for other agents.
- Host-specific paths and commands belong in `README.md`, not in the skill.
- The instruction version lives in the SKILL.md title, `CHANGELOG.md`, and `CITATION.cff`. Other documents refer to "the version in the SKILL.md title" instead of repeating the number. A design-policy change updates those three together; documentation-only edits do not require a version bump but may add an `[Unreleased]` changelog note.
- Files in `examples/` stay prompts. Do not invent metrics, testimonials, sample screenshots, example results, compatibility tests, or performance claims. Mark sample inputs and hypothetical outputs clearly.
- The repository has a `LICENSE` file chosen by the maintainer. Changing or replacing it requires the maintainer's instruction; do not alter licensing as a side effect of improving documentation.

### Validation

Use checks appropriate to the change and tools actually available:

1. Run `git diff --check` in a Git checkout. Inspect the changed files and ensure unrelated work is excluded.
2. Check relative Markdown links, heading anchors, fenced code blocks, and any collapsible sections that changed, including `llms.txt`.
3. For core changes, validate frontmatter with an available compatible parser/validator; verify naming, self-containment, and absence of mandatory client dependencies. Do not claim to have used an unavailable validator.
4. For behavioral changes, review representative requests: conversation-only specification, implementation using generic host tools, and an audit without rendering. Include any scenario specifically affected by the change. Call these instruction reviews or dry runs unless real execution occurred.
5. For examples involving actual implementation, run the relevant available checks. Code reading is not rendered inspection, and one agent's text response is not a cross-client integration test.
6. Report skipped checks and reasons. Do not add an application test harness just to validate a small documentation edit.

There is no universal `npm test`, build command, or bundled executable validator for this repository. Do not invent commands or add dependencies simply to satisfy a generic checklist.

### Delivery and future releases

- Explain the change, its purpose, checks performed, and material remaining limitations. Match the user's requested delivery and existing authorization; do not add a new approval gate to routine authorized work.
- When updating an archive or release as part of the task, build it from the intended revision, preserve relative paths, and verify its contents. Include only intended public files, excluding Git internals and local/private inputs.
- Keep a minimal skill installation separate from the repository: consumers need `skills/provenia/SKILL.md`; AGENTS.md is for repository work.
- Do not claim that publishing, topics, search indexing, releases, or client installation succeeded without evidence from the relevant destination.
