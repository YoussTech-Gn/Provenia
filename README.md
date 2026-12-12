# Provenia

[![MIT license](https://img.shields.io/github/license/YoussTech-Gn/Provenia)](LICENSE)
[![Last commit](https://img.shields.io/github/last-commit/YoussTech-Gn/Provenia)](https://github.com/YoussTech-Gn/Provenia/commits/Master)
[![GitHub stars](https://img.shields.io/github/stars/YoussTech-Gn/Provenia)](https://github.com/YoussTech-Gn/Provenia)

Study references. Extract their language. Build an original interface. Verify the result honestly.

**Provenia is an agent-independent design skill.** A short entry file, [skills/provenia/SKILL.md](skills/provenia/SKILL.md), routes the agent to reference files it reads only when the task needs them. Chat tools that accept one file use the generated single file [portable/PROVENIA.md](portable/PROVENIA.md). The same skill works with any agent that can receive and follow Markdown. The skill itself requires no vendor rewrite, code dependency, account, model, framework, or operating system.

[Quick start](#quick-start) · [Why it is different](#why-it-is-different) · [Examples](examples/README.md) · [Share it](#share-it)

## The problem

Agents produce generic, template-looking, unverifiable UI. They reach for a familiar layout, fill in values they never measured, and report the screen as finished. Provenia forces three things before a design counts: evidence for every value, one identity that belongs to this product, and a record of what was actually checked.

## Why it is different

The skill is a procedure with written failure conditions.

- **Evidence, or the value does not ship.** Each design value is classified MEASURED, INFERRED, DERIVED, DESIGNED, or UNKNOWN. A measured value records its source and method. A designed value records the decision and why it was allowed. UNKNOWN values are not implemented. A skipped check is reported as SKIPPED. The skill counts a result as verified only when the checks it depends on ran.
- **Languages, not templates.** The agent extracts hierarchy, rhythm, proportion, and material behavior from the references you supply. It studies each reference separately. Cloning a composition, or stitching recognizable sections from several products, is a reason to reject the work. Familiar SaaS patterns need cited reference support or an explicit product requirement.
- **One identity and one signature.** The product gets one identity and one named signature, tied to the job it does, recognizable on the first key screen. Typography or a spatial treatment can be the signature. Animation is optional.
- **Soul over polish.** Distinctiveness has to come from the product's job. The skill tells the agent not to add ornament, motion, or shadow in order to look finished. A quiet operational screen can carry the identity through precision and structure.
- **Rendered 320px verification.** For responsive web, inspection includes the live render at 1440, 1024, 768, 390, and 320 CSS px. Code review is not that inspection. When the agent cannot open a browser, emulator, or device, those checks stay skipped and the delivery is an unverified draft.

The same instructions do not give every agent the same tools. A conversation-only session can specify a design and must label rendered checks as skipped.

## Workflow

```mermaid
flowchart LR
  Study --> Extract --> Synthesize --> Apply --> Audit
```

Study → Extract → Synthesize → Apply → Audit.

Intake comes first: scope, constraints, and the tools the agent actually has. The skill's own heading starts at Study because that is where the references enter.

| Phase | Result |
|---|---|
| Intake | Scope, constraints, surface modes, available capabilities, and genuine blockers |
| Study | Separate observations for each reference, with methods and limitations |
| Extract | Rules for typography, color, spacing, shape, depth, and motion |
| Synthesize | One identity, signature, tokens, and responsive/state plan |
| Apply | Requested implementation, using the existing stack and available tools |
| Audit | Evidence table, executed checks, remaining gaps, and honest readiness |

The skill distinguishes MEASURED, INFERRED, DERIVED, DESIGNED, and UNKNOWN evidence. Test results are separate: PASS, FAIL, SKIPPED, or NOT_APPLICABLE.

A browser-review prototype may be one self-contained HTML file. Existing React, native, or other projects keep the requested implementation format. A conversation-only task may produce a design specification. No client is required to generate files or run tools it does not possess.

## Quick start

This is the 60-second path. The agent is already open: place the skill folder (or the single portable file), then paste one prompt. You do not edit `SKILL.md` when you switch agents. The brief changes. The workflow stays.

The per-client blocks below are convenience paths for hosts with a documented skill folder. The generic prompt is the default, including in tools that are not listed. Other clients may use an importer, a settings page, or ordinary file reading. Use their documented mechanism.

1. Give your agent the skill: install the `skills/provenia` folder (blocks below), or attach the single file [portable/PROVENIA.md](portable/PROVENIA.md). If neither is supported, paste the portable file's complete text into the conversation.
2. Add your product brief, reference images, and project files or implementation target.
3. Send this prompt. It uses ordinary language rather than a client-specific command:

```text
Read the attached Provenia skill (SKILL.md, or PROVENIA.md) and use it for this task.

Product: [what it does and who uses it]
Task: [what to analyze, refine, redesign, or build]
Target: [existing project or requested output]
References: [attached images/files or accessible links]
Constraints: [brand, UI language, required screens, unchanged behavior]

Inspect the available project and tools first.
Ask only for missing information that blocks the task.
Apply the workflow with your available, authorized capabilities.
Report what you measured, designed, implemented, verified, or could not verify.
```

Each block below copies the unchanged `skills/provenia` folder (SKILL.md, `references/`, `scripts/`, `assets/`) from `Master` into the project you want designed. On a machine without `curl` and `tar`, download the repository and copy that folder to the same path.

More example briefs: [examples/](examples/README.md).

### Claude Code

Project skill path: `.claude/skills/provenia/SKILL.md`. Personal path, all projects on this machine: `~/.claude/skills/provenia/SKILL.md`. Docs: [Claude Code skills](https://code.claude.com/docs/en/skills).

```bash
mkdir -p .claude/skills
curl -fsSL https://codeload.github.com/YoussTech-Gn/Provenia/tar.gz/Master \
  | tar -xz -C .claude/skills --strip-components=2 Provenia-Master/skills/provenia
```

Then:

```text
/provenia

Refine the existing interface using the attached references.
Inspect the result and report unavailable checks honestly.
```

### Cursor

Cursor loads project skills from `.cursor/skills/` and from `.agents/skills/`. Docs: [Agent Skills](https://cursor.com/docs/skills), [Rules](https://cursor.com/docs/rules).

```bash
mkdir -p .cursor/skills
curl -fsSL https://codeload.github.com/YoussTech-Gn/Provenia/tar.gz/Master \
  | tar -xz -C .cursor/skills --strip-components=2 Provenia-Master/skills/provenia
```

Invoke it with `/provenia` in Agent chat. A rule under `.cursor/rules/` is a pointer, so design tasks pull the skill in even when you forget the slash. Cursor reads `.mdc` files in that folder. Save this as `.cursor/rules/provenia.mdc`:

```markdown
---
description: Use the Provenia skill for reference-led UI design, redesign, design systems, and UI audits. Read the full skill file before designing.
alwaysApply: false
---

When the task is UI design, redesign, a design system, or a design audit, read `.cursor/skills/provenia/SKILL.md` and the references it routes to, and follow them. If that path is missing, read `skills/provenia/SKILL.md`. Follow the files rather than a summary of them. Report a measurement, render, or test only when that check ran in this session.
```

`alwaysApply: false` with a description means Cursor includes the rule when the description matches the task. Personal copy, for every project on this machine: `~/.cursor/skills/provenia/SKILL.md`.

### Codex CLI

Project skill path: `.agents/skills/provenia/SKILL.md`. Docs: [Codex skills](https://developers.openai.com/codex/skills).

```bash
mkdir -p .agents/skills
curl -fsSL https://codeload.github.com/YoussTech-Gn/Provenia/tar.gz/Master \
  | tar -xz -C .agents/skills --strip-components=2 Provenia-Master/skills/provenia
```

Then:

```text
$provenia

Redesign my app using the attached references.
Preserve the existing features, stack, and business logic.
```

Personal copy: `~/.agents/skills/provenia/SKILL.md`.

### Windsurf

Workspace skill path: `.windsurf/skills/provenia/SKILL.md`. Cascade also discovers `.agents/skills/` for cross-agent compatibility. Docs: [Windsurf skills](https://docs.windsurf.com/windsurf/cascade/skills).

```bash
mkdir -p .windsurf/skills
curl -fsSL https://codeload.github.com/YoussTech-Gn/Provenia/tar.gz/Master \
  | tar -xz -C .windsurf/skills --strip-components=2 Provenia-Master/skills/provenia
```

In Cascade, type `@provenia`, or describe a design task and let the description match. Personal copy: `~/.codeium/windsurf/skills/provenia/SKILL.md`.

### Gemini CLI

Workspace paths: `.gemini/skills/provenia/SKILL.md` or `.agents/skills/provenia/SKILL.md`. Docs: [Gemini CLI skills](https://geminicli.com/docs/cli/skills/).

```bash
mkdir -p .gemini/skills
curl -fsSL https://codeload.github.com/YoussTech-Gn/Provenia/tar.gz/Master \
  | tar -xz -C .gemini/skills --strip-components=2 Provenia-Master/skills/provenia
```

Trust the project folder if Gemini CLI asks (`/trust`), then `/skills list` and confirm `provenia` is present. Ask it to use the provenia skill. Activation asks for your consent. The documented installer, from the project directory, is:

```bash
gemini skills install https://github.com/YoussTech-Gn/Provenia.git \
  --path skills/provenia --scope workspace
```

If that command fails on the Gemini CLI you have, use the `curl` block above. The folder is the same.

Personal copy: `~/.gemini/skills/provenia/SKILL.md`. A `GEMINI.md` in the project can point at the file in one line. Keep the skill body in `SKILL.md`, because `GEMINI.md` is loaded on every turn.

### ChatGPT and Claude on the web

Use the single-file build, which contains SKILL.md and every reference. A link is not a substitute when the chat cannot fetch it.

1. Open the raw file: <https://raw.githubusercontent.com/YoussTech-Gn/Provenia/Master/portable/PROVENIA.md>
2. Copy the entire file.
3. Paste it as the first message, or attach it. Send the prompt at the top of this Quick start as the next message, with your brief and references attached.

If the product has a skills or project-files control, attach `PROVENIA.md` there and you can skip the paste on later chats. Tools with a skill loader should install the folder instead, so references load only when needed.

### AGENTS.md pointer

Agents that read `AGENTS.md` (Cursor, Codex, Windsurf, and others) can be pointed at the skill. Put the folder at `skills/provenia/` in that project, or at one of the skill paths above, and add:

```markdown
## Interface design

For UI design, redesign, or a design audit, read and follow the Provenia skill before producing an interface: SKILL.md, then the references it routes to. Look for it at `skills/provenia/SKILL.md`, then in the skill directory this agent already scans. Report a check only when it ran in this session. Task details stay in the conversation.
```

This repository's own [AGENTS.md](AGENTS.md) is that pointer for people and agents working on Provenia itself.

## Example prompt

```text
Use Provenia from the attached SKILL.md.

Product: a focus app for people limiting distracting app use.
Target: the existing React Native project, with an English UI.
Task: redesign home, session setup, and the active-session screen.
References: attached screenshots.
Constraints: preserve features, permission behavior, and business logic.
Delivery: implement all three screens in the current project.
Verification: inspect the actual render with available tools and disclose gaps.
```

The brief is task input, not a change to the skill. Choose the product, language, platform, and deliverable for each project. Longer briefs you can paste: [redesign a landing page](examples/redesign-landing-page.md), [Arabic RTL mobile screens](examples/mobile-screens-arabic-rtl.md), [audit an existing UI](examples/audit-existing-ui.md).

## What "agent-independent" means

The instruction file contains no provider API calls, vendor-specific commands, mandatory model names, fixed installation paths, external instruction files, or required helper scripts. It uses a minimal Agent Skills structure: YAML `name` and `description`, followed by Markdown instructions.

The skill can be loaded natively by clients that support its format, or supplied directly as task instructions to other instruction-following agents. Native discovery, storage location, and invocation syntax belong to the host and may differ.

Portable instructions do not grant unavailable tools or guarantee identical output quality. A text-only agent can analyze and specify; it cannot honestly claim it edited a project, sampled image pixels, or inspected a live render without the corresponding access.

## Three ways to load the same file

| Your agent's capability | What to do | Change SKILL.md? |
|---|---|---|
| Native Agent Skills support | Import or copy the `skills/provenia` directory using the client's supported mechanism | No |
| File access, but no skill loader | Ask it to read `skills/provenia/SKILL.md` completely before working | No |
| Conversation/attachments only | Attach the file or paste its complete contents into the task | No |

A directory such as `.agents/skills/` is a common convention, not a path every agent is required to scan. Follow the host's installation instructions when native registration is desired. Reading the file for a task and permanently registering a skill are different operations.

## Capabilities determine what can be completed

| Available capabilities | Appropriate work |
|---|---|
| Read instructions and discuss | Intake, qualitative analysis, rules, design specification, and an explicitly unverified draft |
| Inspect references and measure | Pixel/design-file observations and documented numerical extraction |
| Read and edit the project | Implementation in the authorized stack and preservation of product behavior |
| Browser, emulator, or device | Actual rendered inspection of available screens, states, and sizes |
| Execution/test tools | Applicable build, lint, interaction, and performance checks |

These capabilities are independent: an agent may have some and lack others. Unavailable checks are reported as SKIPPED. A result cannot be called verified merely because the instructions requested verification. No fake measurements, successful actions, saved files, or persistent memory.

## FAQ

**Which agents can use it?**  
Any agent that can read a Markdown file and follow it. Native skill folders exist for Claude Code, Cursor, Codex CLI, Windsurf, and Gemini CLI. Other agents get the file as an attachment or a paste.

**Do I edit SKILL.md for each project?**  
No. Keep one copy of the skill. Put the product, stack, language, and screens in the brief.

**Why did the agent refuse to call the design verified?**  
A check it did not run stays SKIPPED. A responsive web page is verified after the render is inspected, including at 320 CSS px. Until then the honest label is an unverified draft.

**Can it copy a reference screen?**  
It extracts a language from the references and designs one identity for the product. A verified delivery that clones a reference, or stitches pieces of several, fails the skill's own checklist. A refinement can keep an existing identity. A redesign names which visual traits to leave behind.

**Will it replace my framework?**  
It keeps the stack it finds. A standalone HTML file is the default only for a browser-review prototype when you did not name another format.

**Will two agents produce the same UI?**  
They follow the same instructions. Tools, models, and the references you attach change the result. The shared part is the record: evidence classes, one signature, and checks named honestly.

**What version is this?**  
The version is printed in the title of `SKILL.md`. The changelog lists each release. Git history in this repository starts on 2026-12-01 and does not contain earlier versions.

## Show what you built

There is no gallery in this repository. To show work, open a [Showcase issue](https://github.com/YoussTech-Gn/Provenia/issues/new?template=showcase.yml): a link, the agent you used, screenshots, and what the audit caught. A failed check or a skipped render is worth posting. Share only images and links you have the right to post.

## Files

| Path | Purpose |
|---|---|
| `skills/provenia/` | The skill: `SKILL.md` (entry and routing), `references/` (loaded on demand), `assets/` (rule catalog and verified platform facts), `scripts/`. This is the product. |
| `portable/PROVENIA.md` | Generated single-file build for chat tools. Do not edit; run `node tools/build_portable.mjs`. |
| `tools/` | Repository checks and generators (`check_repo.mjs`, `build_portable.mjs`, `gen_rule_docs.mjs`). |
| `README.md` | How to load it, what a session can verify, and the limits. |
| `examples/` | Prompts to paste. No sample output. |
| `evals/` | Scenarios and pass criteria for checking an agent. No stored results. |
| `AGENTS.md` | Instructions for a coding agent working in this repository. |
| `llms.txt` | Short index for an agent discovering the repo. |
| `docs/SHARING.md` | Draft posts and GitHub settings the maintainer sets by hand. |
| `CONTRIBUTING.md`, `CODE_OF_CONDUCT.md`, `SECURITY.md` | How to propose a change, how to behave, how to report a vulnerability. |
| `CHANGELOG.md`, `CITATION.cff`, `LICENSE` | History, citation, MIT license. |
| `CREDITS.md`, `docs/sources.json` | Projects whose ideas shaped Provenia, with licence and commit. |
| `docs/RESEARCH_LOG.md`, `docs/DECISIONS.md` | Sources read for version 4 and the maintainer's decisions. |

For a minimal native installation, copy the `skills/provenia` directory. The skill has no `openai.yaml`, provider adapter, npm manifest, build step, API key, or required executable script. The version 4 commands (Node.js 22+, no dependencies) are optional: when Node is missing or a command is not available yet, the skill tells the agent to do that step by hand and report it honestly. The older `skills/provenia/scripts/wcag_contrast.py` (Python standard library) still works and is deprecated in favour of `contrast`.

## Limitations and validation

The portable core uses standard Markdown and minimal Agent Skills frontmatter. Static screenshots cannot uniquely establish font identity, authored shadows, motion timing, or responsive behavior. Reference analysis must distinguish observations from new decisions, and unavailable rendering must remain unverified.

Structural validation and checks for client-specific dependencies were performed on v3.2, and again on the current version with an automated check of frontmatter, links, anchors, and code fences. The instructions were also exercised against three text scenarios: conversation-only specification, full refinement using generic host tools, and an HTML audit without a renderer. These checks do not prove end-to-end operation in every agent. The skill claims no cross-client quality score, accessibility certification, performance number, or study of real users. The current version was also read through by three separate agent dry runs (a bounded change, Arabic RTL screens, and a text-only specification) against the criteria in [evals/](evals/README.md). Those were instruction-following checks by one model family, graded by the maintainer side, with no rendering; they are not a cross-client test.

Full verification requires the actual output, relevant tools, and recorded inspection conditions. The skill changes neither the host's permissions nor the user's product requirements.

## Contributing

Keep one authoritative copy of the skill folder. To change design policy, edit `SKILL.md` or the reference that owns the rule, run `node tools/build_portable.mjs` and `node tools/check_repo.mjs`, and record it in [`CHANGELOG.md`](CHANGELOG.md). To adapt a task, change the brief. Client installation notes belong in this README.

When you report a problem, include the instruction version, the agent, what it could actually do, an anonymized brief, what you observed, and which checks ran. Use the [bug report form](https://github.com/YoussTech-Gn/Provenia/issues/new?template=bug_report.yml). The full guide is [`CONTRIBUTING.md`](CONTRIBUTING.md). Conduct is in [`CODE_OF_CONDUCT.md`](CODE_OF_CONDUCT.md).

## License

[MIT](LICENSE). Copyright (c) 2026 YoussTech.

Provenia is MIT. Its design draws on the projects credited in [CREDITS.md](CREDITS.md).

Provenia is MIT. Its design draws on the projects credited in [CREDITS.md](CREDITS.md).

## Share it

If the skill is useful, star the repository and send one draft from [`docs/SHARING.md`](docs/SHARING.md). The drafts are for X, LinkedIn, Reddit (r/ClaudeAI, r/cursor, r/webdev), Hacker News, and Product Hunt. That file also lists the GitHub settings that have to be clicked by hand: description, topics, social preview, the v3.2.0 release, Discussions, and pinning the repo.

## Format and client documentation

- [Agent Skills specification](https://agentskills.io/specification)
- [Adding skills support to an agent](https://agentskills.io/client-implementation/adding-skills-support)
- [Codex skills](https://developers.openai.com/codex/skills)
- [Claude Code skills](https://code.claude.com/docs/en/skills)
- [Cursor Agent Skills](https://cursor.com/docs/skills)
- [Cursor rules](https://cursor.com/docs/rules)
- [Windsurf skills](https://docs.windsurf.com/windsurf/cascade/skills)
- [Gemini CLI skills](https://geminicli.com/docs/cli/skills/)
