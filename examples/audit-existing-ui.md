# Audit an existing UI

Paste this after the agent has read `SKILL.md`. Point it at a real screen. This file asks for an audit only.

```text
Use Provenia for an audit. Read the complete SKILL.md first.
Do not redesign and do not edit project files. A critique is the whole task.

Product: [what it does]
Surface: [URL, file path, or screen name a person can open]
References: [attached screenshots of the current UI, and any reference screenshots you want it judged against]
UI language and direction: [language, LTR or RTL]
What must stay true if a later redesign is authorized: [behavior that is out of scope to change]

Audit the surface that is actually in front of you.
1. Study the current screen. Separate measurements from impressions. If you cannot measure pixels, say numerical extraction is skipped and keep the observations qualitative.
2. List design values that do not trace to a token, a measurement, or a written decision.
3. Check hierarchy, the primary action, touch targets, contrast for the pairs you can compute, and type size at the widths you can open.
4. For a web view, inspect 1440, 1024, 768, 390, and 320 CSS px when you have a browser. Record the environment and the viewport. Skip and name any width you cannot open.
5. Say whether the screen has one identity and one signature, or whether it is using a generic template pattern. Tie that judgment to what is visible.
6. End with readiness: findings only, so this audit is not a verified redesign. Use PASS, FAIL, SKIPPED, or NOT_APPLICABLE for each check you attempted.

Write the findings as a list a maintainer can act on: what you opened, what failed, what you could not run, and the first concrete change you would propose if I ask for a redesign later.
```
