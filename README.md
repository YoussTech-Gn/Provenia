# Provenia

**Reference-led UI design for AI agents.**

Give your agent a product brief and visual references. Provenia guides it through studying the references, defining an original design language, building the interface, and reporting what it actually verified.

Use the same **single-file skill** across agents. Adapt the brief to your project; keep the instructions unchanged.

[Read the skill](skills/provenia/SKILL.md) · [Quick start](#quick-start) · [Installation](#installation) · [Workflow](#the-workflow)

**Instruction version:** 3.3  
**Skill name:** `provenia`  
**Format:** Markdown with Agent Skills frontmatter

## Quick start

1. Give your agent [SKILL.md](skills/provenia/SKILL.md), your reference images, and the relevant project files. Attach the file, let the agent read it locally, or paste its full contents into the conversation.
2. Send a brief like this:

```text
Read the complete SKILL.md and use Provenia for this task.

Product: a focus app for people limiting distracting app use.
Task: redesign home, session setup, and the active-session screen.
Target: the existing React Native project; English UI.
References: attached screenshots.
Constraints: preserve features, permissions, and business logic.
Delivery: implement all three screens in the current project.

Read the project and available design system first.
Ask only for missing information that blocks the task.
Use your available, authorized tools and report what you verified.
```

3. The agent starts with the brief and reference analysis, then works through the applicable phases. If you want a critique or specification only, say so in the brief.

**No change to SKILL.md is needed when you switch agents, frameworks, products, or UI languages.**

## What the skill brings to a design task

- **Reference analysis:** study each reference separately and record what is visible, measurable, inferred, or missing.
- **One original identity:** extract a coherent language rather than copy a layout or combine unrelated sections.
- **Consistent implementation:** define semantic tokens, typography, spacing, shape, depth, and meaningful component states.
- **Product fidelity:** retain the requested features, business logic, stack, and permissions.
- **Usable behavior:** account for responsive layout, keyboard and touch access, RTL, text scaling, motion, and recovery states.
- **Honest verification:** inspect the actual output with available tools and disclose checks that could not run.

The skill distinguishes **MEASURED**, **INFERRED**, **DERIVED**, **DESIGNED**, and **UNKNOWN** evidence. Test outcomes are recorded separately as **PASS**, **FAIL**, **SKIPPED**, or **NOT_APPLICABLE**.

## The workflow

| Phase | What you get |
|---|---|
| Intake | Scope tier (Lite, Spec-only, or Full), product scope, constraints, surface modes, available capabilities, and real blockers |
| Study | Separate reference observations with methods, uncertainty, and unseen states |
| Extract | Rules for typography, palette, spacing, shape, depth, and motion |
| Synthesize | One identity, a named signature, tokens, and responsive/state behavior |
| Apply | The requested implementation using the appropriate stack |
| Audit | Evidence tables, executed checks, findings, and remaining limitations |

The output follows your request: an analysis, a design specification, a standalone HTML prototype, or implementation in your existing app. Staged review is used when requested; a complete implementation request does not require an artificial stop after two screens.

## Installation

Native skill installation is optional. Choose the loading method your agent supports:

| Your environment | Load Provenia this way |
|---|---|
| Agent Skills-compatible client | Import or copy the `skills/provenia` directory through its supported mechanism |
| Agent with file access | Ask it to read `skills/provenia/SKILL.md` completely before starting |
| Chat with attachments | Attach SKILL.md and include your task brief |
| Text-only chat | Paste the complete SKILL.md, then your brief |

A repository link alone does not register a persistent skill. If the agent cannot retrieve a linked file, attach or paste it. Directory discovery and invocation syntax depend on the client; `.agents/skills/` is a convention, not a path every agent scans.

To download the source with Git:

```bash
git clone https://github.com/YoussTech-Gn/Provenia.git
```

<details>
<summary>Optional: native Codex setup</summary>

Copy `skills/provenia` into the target project's `.agents/skills/` directory. The entry point is:

```text
.agents/skills/provenia/SKILL.md
```

Invoke it in the Codex conversation:

```text
$provenia

Redesign my app using the attached references.
Preserve the existing features, stack, and business logic.
```

</details>

<details>
<summary>Optional: native Claude Code setup</summary>

Copy `skills/provenia` into the target project's `.claude/skills/` directory. The entry point is:

```text
.claude/skills/provenia/SKILL.md
```

Invoke it in the Claude Code conversation:

```text
/provenia

Refine the existing interface using the attached references.
Inspect the result and report unavailable checks honestly.
```

</details>

These are convenience examples, not a restriction to two tools. Other agents can load the same file using their documented importer, instruction settings, file-reading tools, or conversation input. No provider-specific rewrite is required.

## What to include in your brief

Provide the product's purpose, intended users, required screens or flows, implementation target, real content, visual references, brand constraints, UI languages, and behavior that must remain unchanged. Include any existing design-system files.

If you want independent design without references, authorize that explicitly. If you want a review before implementation, specify the review point.

## Available tools determine what can be verified

| Capability | What it enables |
|---|---|
| Conversation and instruction reading | Intake, qualitative analysis, rules, and design specifications |
| Reference access and measurement | Documented pixel or design-file measurements |
| Project reading and editing | Implementation in the authorized project |
| Browser, emulator, or device | Actual rendered inspection of screens, states, and sizes |
| Execution and test tools | Applicable build, lint, interaction, and performance checks |

Provenia supplies instructions, not tool access or permissions. A text-only agent can write a specification, but cannot claim it sampled pixels, edited files, or inspected a render without those capabilities. Unavailable checks remain SKIPPED, and an unverified draft is labeled accordingly.

Static screenshots do not uniquely establish font identity, authored shadow parameters, motion timing, or responsive behavior. The workflow records those limits instead of inventing precision. Identical instructions do not guarantee identical output quality across agents.

## Package contents

| File | Purpose |
|---|---|
| [SKILL.md](skills/provenia/SKILL.md) | Complete, portable design workflow in one file |
| README.md | Quick start, installation examples, and scope |
| [AGENTS.md](AGENTS.md) | Guidance for agents maintaining and improving this repository |

No npm package, API key, server, build step, executable script, or client-specific metadata is required. For a minimal native installation, copy only `skills/provenia`.

## Validation status

Version 3.2 passed structural/frontmatter checks and checks for client-specific dependencies. Its instructions were exercised against three text scenarios: conversation-only specification, full refinement through generic host tools, and an HTML audit without a renderer.

Version 3.3 adds scope tiers (Lite, Spec-only, Full) so small tasks do not carry the full paperwork. It has had no execution test; only a read-through of the new section.

These were instruction-following checks. End-to-end behavior across different agent products and real-user comprehension have not been verified. No accessibility certification or performance guarantee is claimed.

## Feedback and contributions

[Open an issue](https://github.com/YoussTech-Gn/Provenia/issues) with the instruction version, agent/tool capabilities, anonymized brief and references, observed behavior, and what should improve. Include unavailable checks and distinguish measurements from opinions.

Keep one authoritative SKILL.md. Change the brief for a new task; change the skill only when improving the reusable design policy. Keep client-specific setup notes outside the core instructions.

For future repository work, have your agent read [AGENTS.md](AGENTS.md) first. It covers file responsibilities, portability, validation, versioning, and delivery. It is not required when using the skill in another project.

## License

A reuse license has not been selected yet. Licensing terms will be documented in a LICENSE file when chosen by the maintainer.

## Documentation

- [Agent Skills specification](https://agentskills.io/specification)
- [Adding skills support to an agent](https://agentskills.io/client-implementation/adding-skills-support)
- [Codex skills](https://developers.openai.com/codex/skills)
- [Claude Code skills](https://code.claude.com/docs/en/skills)
