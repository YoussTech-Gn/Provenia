# Provenia

Study references. Extract their language. Build an original interface. Verify the result honestly.

**Provenia is an agent-independent design skill.** Use the same instruction file with any agent that can receive and follow Markdown. No vendor-specific rewrite, code dependency, account, model, framework, or operating system is required by the skill itself.

**Skill name:** `provenia`  
**Instruction version:** 3.2  
**Instructions:** [skills/provenia/SKILL.md](skills/provenia/SKILL.md)

## Start here: use it in any agent

1. Give your agent the complete [SKILL.md](skills/provenia/SKILL.md): attach it, let the agent read the local file, or provide a retrievable file link. If none of those is supported, paste the file's complete text into the conversation.
2. Add your product brief, reference images, and project files or implementation target.
3. Send this prompt. It uses ordinary language rather than a client-specific command:

```text
Read the complete attached SKILL.md and use Provenia for this task.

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

**You do not edit SKILL.md when switching agents.** The task brief changes; the design workflow stays the same. If an agent cannot access the full file, provide its content through a supported input instead of asking it to pretend it read a link.

## What “agent-independent” means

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

## Optional client examples

These are convenience examples for two clients, not the scope of supported instruction use. The generic prompt above remains the default, including in tools not listed here.

### Codex

For native project discovery, place the unchanged skill directory so the entry point is:

```text
.agents/skills/provenia/SKILL.md
```

Then invoke it in the agent conversation:

```text
$provenia

Redesign my app using the attached references.
Preserve the existing features, stack, and business logic.
```

### Claude Code

For native project discovery, place the unchanged skill directory so the entry point is:

```text
.claude/skills/provenia/SKILL.md
```

Then invoke it in the agent conversation:

```text
/provenia

Refine the existing interface using the attached references.
Inspect the result and report unavailable checks honestly.
```

Other clients may use an importer, settings page, project instruction loader, a different directory, or ordinary file-reading instructions. Use their documented mechanism; do not assume the two commands above work everywhere. Native integrations are optional, and the distributed skill has no required client-specific metadata.

## Example product brief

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

The brief is task input, not a change to the skill. Choose the product, language, platform, and deliverable for each project.

## Workflow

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

## Files in this package

| Path | Purpose |
|---|---|
| `README.md` | Generic usage, optional client examples, capabilities, and limitations |
| `skills/provenia/SKILL.md` | Complete portable skill instructions |

Only these two text files are distributed. The skill itself remains one file. No `openai.yaml`, provider-specific adapters, npm manifest, build step, API key, or executable script is required. For a minimal native installation, copy only the `skills/provenia` directory.

## Limitations and validation

The portable core uses standard Markdown and minimal Agent Skills frontmatter. Static screenshots cannot uniquely establish font identity, authored shadows, motion timing, or responsive behavior. Reference analysis must distinguish observations from new decisions, and unavailable rendering must remain unverified.

Structural validation and checks for client-specific dependencies were performed on v3.2. The instructions were also exercised against three text scenarios: conversation-only specification, full refinement using generic host tools, and an HTML audit without a renderer. These checks do not prove end-to-end operation in every agent. No cross-client quality guarantee, accessibility certification, performance guarantee, or real-user comprehension result is claimed.

Full verification requires the actual output, relevant tools, and recorded inspection conditions. The skill changes neither the host's permissions nor the user's product requirements.

## Updating and contributing

Keep one authoritative copy of SKILL.md. To change design policy, edit that file and validate its frontmatter; to adapt a task, change the brief. Client installation notes belong in this README, not in the core workflow.

When reporting a problem, include the instruction version, agent/tool capabilities, anonymized task inputs, observed behavior, and unavailable checks. Distinguish actual tests from heuristic review.

## License

No reuse license has been selected yet. Add a LICENSE file when the maintainer chooses the terms.

## Format and client documentation

- [Agent Skills specification](https://agentskills.io/specification)
- [Adding skills support to an agent](https://agentskills.io/client-implementation/adding-skills-support)
- [Codex skills](https://developers.openai.com/codex/skills)
- [Claude Code skills](https://code.claude.com/docs/en/skills)
