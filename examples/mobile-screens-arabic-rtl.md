# Mobile app screens with Arabic and RTL

Paste this after the agent has read `SKILL.md`. Attach your own references. This file is the brief, not a screen set.

```text
Use Provenia. Read the complete SKILL.md before you design.

Product: [what the app does, in one sentence]
Who it is for: [primary user]
Task: Design a mobile screen set with an Arabic UI and right-to-left layout.
Screens:
  1. [name — the job of this screen]
  2. [name — the job of this screen]
  3. [name — the job of this screen]
Target: [existing app and stack, or "interactive HTML prototype at phone width"]
References: the attached screenshots. Study each one separately. Note which references are already RTL and which are LTR.
Copy: write the UI in Arabic. Where I have supplied strings below, use them. Where I have not, write short Arabic UI copy and mark it as drafted copy.
  - [screen]: [string, or "draft the label"]
Constraints:
  - Direction is RTL. Use logical properties. Mirror navigation and directional icons where the direction carries meaning.
  - Leave logos, photographs, embedded Latin text, numerals, and media controls in their correct direction.
  - Pair Arabic and Latin if a string mixes both, and isolate the bidirectional runs.
  - Preserve these behaviors exactly: [list, or "none yet"]
  - Phone widths to support: [devices or CSS px widths]
Delivery: implement the screens in the target above, with a way to inspect each screen.
Verification:
  - Inspect a render at the phone widths above, including a 320 CSS px web viewport when the target is web.
  - Record RTL support per screen as verified, partial, or not tested, and say what you clicked or could not render.
  - If you cannot render, deliver an unverified draft and list the checks you skipped.
Report one signature for this product, the evidence class for type and spacing, and any Latin habit you refused to copy onto Arabic text.
```
