# Installing Provenia

## The fast way

**Let the assistant do it (any system).** Send this to an assistant that can read files and run commands:

> Install the Provenia skill. Copy the folder `skills/provenia` from github.com/YoussTech-Gn/Provenia into this project's `.agents/skills/` and `.claude/skills/` folders.

This works on Mac, Windows and Linux because the assistant runs the right commands for your system.

**Mac or Linux terminal.** `curl`, `tar` and `sh` come with the system. In your project folder:

```bash
curl -fsSL https://raw.githubusercontent.com/YoussTech-Gn/Provenia/Master/install.sh | sh
```

This copies the skill to `.agents/skills/provenia` (read by Codex, Cursor, Windsurf and Gemini CLI) and to `.claude/skills/provenia` (Claude Code). To install for your whole machine instead, add `-s -- --global` after `sh`. Read [`install.sh`](../install.sh) first if you like: it downloads one archive from GitHub, copies one folder, and changes nothing else. It was tested on Linux; on macOS it relies on the system `tar`, which is a different program, and the script has a fallback for that but has not been run on a Mac.

**Windows.** Use the message above, or run the Mac and Linux command inside WSL or Git Bash. There is no PowerShell installer yet.

**ChatGPT or Claude on the web.** Paste [`portable/PROVENIA.md`](../portable/PROVENIA.md) into the chat. Nothing to install; command-line checks stay skipped there.

## Install by hand, per assistant

Each option copies the unchanged `skills/provenia` folder (`SKILL.md`, `references/`, `scripts/`, `assets/`) into the project you want designed. Copy the whole folder, not only `SKILL.md`. The starter prompt at the end of this page works in any tool, including ones not listed. Other clients may use an importer, a settings page or plain file reading; use their documented mechanism.

| Agent | Project path | Invoke |
|---|---|---|
| [Claude Code](https://code.claude.com/docs/en/skills) | `.claude/skills/provenia` | `/provenia` |
| [Cursor](https://cursor.com/docs/skills) | `.cursor/skills/provenia` (or `.agents/skills/`) | `/provenia` in Agent chat |
| [Codex CLI](https://developers.openai.com/codex/skills) | `.agents/skills/provenia` | `$provenia` |
| [Windsurf](https://docs.windsurf.com/windsurf/cascade/skills) | `.windsurf/skills/provenia` | `@provenia` in Cascade |
| [Gemini CLI](https://geminicli.com/docs/cli/skills/) | `.gemini/skills/provenia` | ask it to use the provenia skill |

Install into any of those paths (replace `<dir>` with the parent skills folder from the table):

```bash
mkdir -p <dir>
curl -fsSL https://codeload.github.com/YoussTech-Gn/Provenia/tar.gz/Master \
  | tar -xz -C <dir> --strip-components=2 Provenia-Master/skills/provenia
```

On a machine without `curl` and `tar`, download the repository and copy `skills/provenia` to the same path. Personal copies for every project on your machine live under `~/.claude/skills/`, `~/.cursor/skills/`, `~/.agents/skills/`, `~/.codeium/windsurf/skills/` and `~/.gemini/skills/`.

**Cursor rule (optional).** A rule is a pointer, so design tasks pull the skill in even when you forget the slash. Save as `.cursor/rules/provenia.mdc`:

```markdown
---
description: Use the Provenia skill for reference-led UI design, redesign, design systems, and UI audits. Read the full skill file before designing.
alwaysApply: false
---

When the task is UI design, redesign, a design system, or a design audit, read `.cursor/skills/provenia/SKILL.md` and the references it routes to, and follow them. If that path is missing, read `skills/provenia/SKILL.md`. Follow the files rather than a summary of them. Report a measurement, render, or test only when that check ran in this session.
```

**Gemini CLI.** Trust the project folder if asked (`/trust`), then run `/skills list` to confirm `provenia` is present. The documented installer also works: `gemini skills install https://github.com/YoussTech-Gn/Provenia.git --path skills/provenia --scope workspace`. If it fails on your version, use the `curl` block; the folder is the same.

**ChatGPT and Claude on the web.** Use the single-file build, which contains `SKILL.md` and every reference. Copy the raw file <https://raw.githubusercontent.com/YoussTech-Gn/Provenia/Master/portable/PROVENIA.md>, paste it as the first message (or attach it), then send the prompt from the quick start. If the product has a project-files control, attach it there once. A link is not a substitute when the chat cannot fetch it. Chat sessions cannot run the commands, so rendered checks stay skipped and the result is an unverified draft.

**`AGENTS.md` pointer.** Agents that read `AGENTS.md` can be pointed at the skill. Put the folder at `skills/provenia/` (or a path above) and add:

```markdown
## Interface design

For UI design, redesign, or a design audit, read and follow the Provenia skill before producing an interface: SKILL.md, then the references it routes to. Look for it at `skills/provenia/SKILL.md`, then in the skill directory this agent already scans. Report a check only when it ran in this session. Task details stay in the conversation.
```

This repository's own [`AGENTS.md`](../AGENTS.md) is the instruction file for people and agents working on Provenia itself.

## The starter prompt

After the skill is installed (or attached), send this. It is ordinary language, not a client-specific command:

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

You never edit `SKILL.md` when you switch agents or products. The brief changes; the workflow stays.

## Optional gate hooks

Provenia does not install a hook. If you want the agent to keep working when the gate is not verified, copy one snippet and replace `<skill>` with the path of the installed skill folder.

| Client | Snippet in this repository | Where you paste it |
|---|---|---|
| Claude Code | `skills/provenia/assets/hooks/claude-settings.json` | Your Claude Code settings, under `hooks.Stop` |
| Cursor | `skills/provenia/assets/hooks/cursor-hooks.json` | `.cursor/hooks.json` in the project, which you create |

The Claude snippet is a `Stop` command. It blocks by printing a JSON `decision` of `block` and a `reason`, then exits 0. When Claude is already continuing because a stop hook blocked (`stop_hook_active`), the command exits without blocking. The Cursor snippet is a `stop` hook (`"version": 1`) that prints `followup_message`. It stops after `loop_count` reaches 5, the default `loop_limit` read from the Cursor hooks page on 2026-12-14. Neither command writes into your settings.

## Capabilities decide what can be finished

| Available capabilities | Appropriate work |
|---|---|
| Read instructions and discuss | Intake, analysis, rules, a design specification, an explicitly unverified draft |
| Inspect references and measure | Pixel observations and numerical extraction (`measure-image`, `contrast`) |
| Read and edit the project | Implementation in the existing stack (`doctor`, `lint`) |
| A browser | Rendered inspection at several widths, RTL and accessibility checks (`render`) |
| Execution and test tools | Build, lint and interaction checks, and the gate |

Unavailable checks are reported as SKIPPED.
