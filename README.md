# Provenia

[![MIT license](https://img.shields.io/github/license/YoussTech-Gn/Provenia)](LICENSE)
[![Last commit](https://img.shields.io/github/last-commit/YoussTech-Gn/Provenia)](https://github.com/YoussTech-Gn/Provenia/commits/Master)
[![GitHub stars](https://img.shields.io/github/stars/YoussTech-Gn/Provenia)](https://github.com/YoussTech-Gn/Provenia)

**Provenia helps an AI coding assistant design interfaces that look like they belong to your product, and then proves it checked its own work.**

## The problem

Ask an AI assistant to design a screen and you usually get the same thing: a familiar template with colors and spacing it made up. Then it tells you the screen is finished, and you have no way to know whether it ever looked at the result.

## What Provenia changes

Provenia is a set of instructions and small tools that you give to your assistant. With it, the assistant must:

1. **Study your references** (screenshots, existing screens) one by one and learn what makes them look the way they do.
2. **Build one original look for your product**, not a copy of a reference and not a patchwork of several.
3. **Back every number with evidence.** A color, a size or a spacing is either measured from something real, or marked as a design decision, or marked as unknown and left out.
4. **Check the result and say honestly what it checked.** If it could not open a browser, the work is called an unverified draft, not "done".

It works for websites (including Next.js) and for mobile apps built with React Native and Expo. It has built-in support for Arabic and right-to-left layouts.

## Start in three steps

**1. Install it.** Pick the line that matches you:

| You use | Do this |
|---|---|
| **Any assistant that can read files and run commands** (works on Mac, Windows and Linux) | Send it this message: *"Install the Provenia skill. Copy the folder `skills/provenia` from github.com/YoussTech-Gn/Provenia into this project's `.agents/skills/` and `.claude/skills/` folders."* |
| **A Mac or Linux terminal** (`curl`, `tar` and `sh` are already installed) | Run `curl -fsSL https://raw.githubusercontent.com/YoussTech-Gn/Provenia/Master/install.sh \| sh` in your project folder. |
| **Windows** | Use the message above, or run the Mac/Linux line inside WSL or Git Bash. |
| **ChatGPT or Claude on the web** | Paste the single file [portable/PROVENIA.md](portable/PROVENIA.md) into the chat. Nothing to install. |

Either way the skill lands where Claude Code, Cursor, Codex, Windsurf and Gemini CLI look for it. More options: [docs/INSTALL.md](docs/INSTALL.md).

**2. Add your brief:** what the product does, who uses it, and your reference images.

**3. Ask your assistant to use Provenia** for the design task. A ready-to-paste message is in [docs/INSTALL.md](docs/INSTALL.md), and longer examples are in [examples/](examples/README.md).

You do not edit the skill for each project. Only the brief changes.

## The tools that come with it

Provenia also includes a few commands your assistant can run to measure instead of guess. They need [Node.js](https://nodejs.org) 22 or newer, and nothing else to install.

| Command | What it does, in plain words |
|---|---|
| `doctor` | Looks at your project and reports what it is built with. |
| `measure-image` | Reads real colors from a reference image and says how sure it is. |
| `contrast` | Checks whether two colors are readable together. |
| `lint` | Scans your code for 77 problems: hard-coded colors, layouts that break in right-to-left, accessibility gaps, and more. |
| `render` | Opens your page in a browser at five screen widths and takes screenshots. |
| `gate` and `report` | Decide whether the work can honestly be called verified, and write a short report of what was and was not checked. |

If Node.js is missing, the assistant does those steps by hand and says so.

## What to expect, honestly

- Provenia does not make the assistant a better designer by magic. It makes the assistant show its evidence and stop pretending.
- Different assistants give different results. The same rules apply to all of them.
- **This release (4.0.0) has not been tested on a real Android phone.** Checks on a phone, and a full browser render of React Native apps, are planned for 4.1. Until then, a mobile screen can pass the code checks but cannot be called fully verified.
- Browser checks were tested with Chrome and Edge. Playwright support is written but was not run.
- Expo 58 with React Native 0.89 is newer than anything the NativeWind project documents, so Provenia flags that combination as a warning, not an error.

## Where things are

| | |
|---|---|
| [skills/provenia/](skills/provenia/) | The skill itself. This is the product. |
| [portable/PROVENIA.md](portable/PROVENIA.md) | The same skill as one file, for chat apps. Generated; do not edit. |
| [install.sh](install.sh) | The one-line installer. |
| [docs/INSTALL.md](docs/INSTALL.md) | Installation for each assistant, and the starter message. |
| [docs/MIGRATION_3_TO_4.md](docs/MIGRATION_3_TO_4.md) | What changed from version 3. |
| [examples/](examples/README.md) | Briefs you can paste. |
| [CHANGELOG.md](CHANGELOG.md) | What each release changed. |
| [CREDITS.md](CREDITS.md) | The projects whose ideas shaped Provenia. |
| [AGENTS.md](AGENTS.md) | Notes for assistants working on Provenia itself. |

## Questions

**Do I have to be a developer?** You need an AI coding assistant that can read files. Setup is copying one folder.

**Can it copy a design I like?** No. It learns from references and builds something of its own. Copying a reference fails its own checklist.

**Will it change my framework?** No. It works with the stack it finds.

**Which version is this?** The version is in the title of `skills/provenia/SKILL.md`, and [CHANGELOG.md](CHANGELOG.md) lists every release.

## Contributing and license

To report a problem, use the [bug report form](https://github.com/YoussTech-Gn/Provenia/issues/new?template=bug_report.yml) and say which assistant you used and which checks ran. To show something you made, open a [Showcase issue](https://github.com/YoussTech-Gn/Provenia/issues/new?template=showcase.yml); a failed check is worth posting too. How to propose a change is in [CONTRIBUTING.md](CONTRIBUTING.md).

[MIT license](LICENSE). Copyright (c) 2026 YoussTech.
