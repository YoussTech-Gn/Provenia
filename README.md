# Provenia

[![MIT license](https://img.shields.io/github/license/YoussTech-Gn/Provenia)](LICENSE)

**Original interfaces, with a record of what was actually checked.**

Provenia is a design skill for AI coding assistants. It helps your assistant study visual references, build an interface that fits your product, and explain the choices behind it.

Use it to build a new screen, improve an existing one, or review a design. It covers websites and React Native / Expo apps, including Arabic and right-to-left layouts.

## Copy this and start

Open your project in your coding assistant. Replace the task below with yours, then send the whole message:

```text
Install and use Provenia in this project:
https://github.com/YoussTech-Gn/Provenia

Follow the repository's installation guide for this assistant.
If Provenia is already installed, use that copy.

My task: [describe what you want to build, improve or review]

Read the skill and follow it for this task.
Keep the existing framework, features and behavior.
Tell me what you changed, what you checked, and what remains unverified.
```

Attach your screenshots or design references, and mention any language or product constraints. For an existing interface, you can ask the assistant to preserve its current look.

For manual setup and instructions for each assistant, see the [installation guide](docs/INSTALL.md).

Once installed, start future tasks with **“Use Provenia to…”**. Keep the skill as it is; only your task changes.

## An example request

```text
Use Provenia to improve the checkout screen in this project.
Keep the payment flow and validation unchanged.
Use the attached screenshots as visual references.
The interface is in Arabic and must work right to left.
Check it on small screens and explain anything you could not verify.
```

For a review without changes, ask: **“Use Provenia to review this screen. List the problems; do not edit any files.”** See more [example briefs](examples/README.md).

## What you get

- **A design shaped by your product.** References guide the work; the assistant is instructed to create an original interface and preserve your product's behavior.
- **Reasons behind the choices.** Measured colors, sizes and spacing are distinguished from deliberate design decisions. Unresolved values must be identified rather than silently invented.
- **A clear handoff.** The assistant reports what changed, which checks passed or failed, and what it could not check. An unavailable browser means rendered checks remain unverified.

Your assistant can run the included tools for measurements, contrast, code checks and browser audits. You do not need to learn the commands to get started; the [command guide](skills/provenia/references/scripts.md) explains them.

## Using a chat app instead?

Attach the [single-file version](https://raw.githubusercontent.com/YoussTech-Gn/Provenia/Master/portable/PROVENIA.md), or paste its contents into your chat. Add your task and references, and ask the assistant to use Provenia. There is nothing to install.

You can get a design review or specification. Implementation and live checks depend on the tools available in that chat; unavailable checks remain unverified.

## What it can verify

- **Web:** code checks and browser audits at several screen widths, including Arabic/RTL checks. Command-line tools require Node.js 22 or newer. Browser audits also need an existing Chrome, Chromium, Edge or usable Playwright Chromium installation.
- **React Native / Expo:** code checks are available. Native-device audits and automated rendering of React Native web builds are planned for 4.1. The current release has not been tested on a real Android phone; code checks alone do not verify a native screen.
- **Browser coverage:** audits have been tested with Chrome and Edge. Playwright support is implemented; execution with its browser remains untested.

Results depend on the assistant and its tools. Verification supports human review; production readiness and accessibility compliance still need their own review.

## More information

[Installation](docs/INSTALL.md) · [Examples](examples/README.md) · [Commands](skills/provenia/references/scripts.md) · [Release history](CHANGELOG.md) · [Credits](CREDITS.md)

Found a problem? [Open a bug report](https://github.com/YoussTech-Gn/Provenia/issues/new?template=bug_report.yml) with the assistant you used, what you expected, and the checks that ran. To propose a change, read [Contributing](CONTRIBUTING.md).

[MIT license](LICENSE). Copyright (c) 2026 YoussTech.
