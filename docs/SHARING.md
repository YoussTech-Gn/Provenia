# Sharing Provenia

> **Out of date for 4.0.0.** Every draft below describes version 3.3 ("one Markdown file", "no scripts"). Version 4 ships a skill folder with commands that measure, lint, render and gate. Rewrite the drafts from the 4.0.0 README before posting any of them.

Drafts you can paste. Each one says what the repository contains today: one instruction file, version 3.3, MIT license, copyright YoussTech. Add a star count, a user count, a quote, or a logo only after that thing is real and you are willing to point at it.

Posting is manual. This file does not submit anything.

## X

```text
Provenia is a design skill for coding agents: one Markdown file.

The agent studies your references, extracts a design language, builds an original interface, and reports what it actually measured and rendered. Checks it did not run stay unchecked.

https://github.com/YoussTech-Gn/Provenia
```

## LinkedIn

```text
I published Provenia, a design skill any coding agent can follow.

It is one instruction file (version 3.3). The agent studies reference screens, extracts the design language, and builds an interface with its own identity. Every type size, color, and space has to trace to a measurement or a documented decision. If the agent cannot render the screen, it has to say the work is unverified.

The README has copy-paste steps for Claude Code, Cursor, Codex CLI, Windsurf, Gemini CLI, and for ChatGPT or Claude on the web if you paste the file.

MIT license.
https://github.com/YoussTech-Gn/Provenia
```

## Reddit

Read the current rules of each subreddit before posting. These drafts are the post body. They do not include a claim about users or results.

### r/ClaudeAI

Title:

```text
Provenia: a design skill that tells Claude to study references and audit the UI
```

Body:

```text
Provenia is one Markdown file I give to an agent before it designs an interface.

Claude Code path:

    .claude/skills/provenia/SKILL.md

Then `/provenia`, plus a brief and your own reference screenshots.

The skill tells the agent to extract a design language, keep one signature for the product, and mark any check it did not run as skipped. A 320px review counts only if it actually opened the page.

https://github.com/YoussTech-Gn/Provenia

Instruction version 3.3. MIT.
```

### r/cursor

Title:

```text
Provenia, a design skill for Cursor: evidence, one identity, and a render check
```

Body:

```text
Place the file at:

    .cursor/skills/provenia/SKILL.md

The README also has a pointer rule you can save as `.cursor/rules/provenia.mdc`.

Ask Cursor to read the skill, then give it your references and the product. It is instructed to trace design values and, when it has a browser, to inspect a rendered page including 320 CSS px. If it cannot render, it is supposed to say so.

https://github.com/YoussTech-Gn/Provenia
```

### r/webdev

Title:

```text
A skill file that tells coding agents how to design from references
```

Body:

```text
The usual failure is a page that looks like a template, with values the agent never measured.

Provenia is a Markdown skill the agent has to follow. It studies each reference, extracts type, color, space, shape, and depth, designs one original identity, and audits the result. On the web, the audit includes a rendered check at small widths when a browser is available. There is no component library. You keep your stack.

https://github.com/YoussTech-Gn/Provenia

One file, instruction version 3.3, MIT.
```

## Hacker News

Title:

```text
Show HN: Provenia – a Markdown skill that makes coding agents design from evidence
```

Use `https://github.com/YoussTech-Gn/Provenia` as the link. Then leave this as the first comment from the author account:

```text
Provenia is one SKILL.md file. An agent reads it and does reference-led UI work: study each reference, extract a design language, synthesize an original interface, apply it in the project's stack, and audit.

Design values are classified as measured, inferred, derived, designed, or unknown. Unknown values are not supposed to be implemented. Rendered checks, including a 320 CSS px pass for responsive web, count only when the agent actually rendered the screen. Otherwise the result is an unverified draft.

There is no library, no hosted app, and no benchmark. Instruction version 3.3, MIT.
https://github.com/YoussTech-Gn/Provenia

Happy to answer how the evidence classes work and where the skill refuses to claim a result.
```

## Product Hunt

Use the live category list on the submission form. The fields below fit the usual limits.

Name:

```text
Provenia
```

Tagline (under 60 characters):

```text
Design skill that makes agents show their evidence
```

Description:

```text
Provenia is one Markdown file you give to a coding agent. It studies your visual references, extracts a design language, and builds an original interface in your existing stack. Every design value has to be measured or explicitly decided. Checks the agent did not run stay unchecked, including a rendered review at 320px when the target is responsive web.

Place the file where your agent loads skills, or paste it into a chat. The README covers Claude Code, Cursor, Codex CLI, Windsurf, Gemini CLI, and ChatGPT or Claude on the web.

Instruction version 3.3. MIT license. This is the first public packaging of the skill.
```

First comment:

```text
Quick start is in the README. If you try it, a useful reply is what the audit caught: a value that changed after a real render, or a check the agent had to leave skipped. Showcase issues on the repo are there for that.
```

The showcase form is [`.github/ISSUE_TEMPLATE/showcase.yml`](../.github/ISSUE_TEMPLATE/showcase.yml). It works after this file is on the default branch.

## GitHub settings to do by hand

These cannot be set from a pull request. Do them on [YoussTech-Gn/Provenia](https://github.com/YoussTech-Gn/Provenia) while logged in as someone with admin rights. Checked against the public repo on 2026-12-01.

- [ ] **About description.** Already set, and worth keeping:

  ```text
  Evidence-based AI design skill: study references, extract their language, build an original UI, verify it honestly. Works with any agent
  ```

  A shorter replacement, if you want one:

  ```text
  Agent-independent design skill. Study references, extract a design language, build an original interface, and verify every value against evidence.
  ```

- [ ] **Topics.** Add any of these that are missing: `agent-skills`, `design`, `ui`, `frontend`, `llm`, `markdown`. The public page did not list topics when this checklist was written.

- [ ] **Social preview.** Repository Settings → General → Social preview. The public page is still using GitHub's automatic Open Graph image. Upload a 1280×640 image to replace it. Suggested content: the name Provenia and the line "Study references. Extract a language. Build an original interface. Verify it." Leave out other companies' logos, star counts, quotes, and screenshots of work the project did not produce.

- [ ] **Release v3.3.0.** There is no `v3.3.0` tag yet. After this packaging is on `Master`, open Releases → Draft a new release. Tag `v3.3.0` on `Master`. Title: `Provenia 3.3.0`. Release notes can be the 3.3.0 section of [`CHANGELOG.md`](../CHANGELOG.md). The changelog link for 3.2.0 currently points at commit `6b4e090`, which added the skill file. Tag the `Master` commit you intend to publish.

- [ ] **Discussions.** Off. `https://github.com/YoussTech-Gn/Provenia/discussions` returns 404. Turn it on under Repository Settings → General → Features → Discussions. The issue-template contact link points there.

- [ ] **Pin the repository** on the GitHub profile that should show it (profile → Customize pins).

Two extras the files in this repository assume:

- [ ] **Labels** `bug`, `enhancement`, and `showcase`. Issue forms request them. GitHub applies a label only when it already exists. Repository → Issues → Labels.
- [ ] **Private vulnerability reporting.** Repository Settings → General → Security → Private vulnerability reporting. [`SECURITY.md`](../SECURITY.md) sends people there first, and to the maintainer email if the page is off.
