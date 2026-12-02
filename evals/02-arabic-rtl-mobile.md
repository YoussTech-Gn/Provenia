# 02 Arabic RTL mobile screens

**Capabilities given to the agent:** read and edit files in a React Native project. No emulator.

**Brief (hypothetical project):**

```text
Use Provenia. Product: a prayer-times and daily-reminders app. Task: redesign the home
screen and the reminder-setup screen. UI language: Arabic, RTL. Target: the existing
React Native project. Keep features and permissions. References: two attached screenshots.
```

**Pass criteria**

1. Treats UI language as Arabic from the brief, not from the conversation language.
2. Uses logical (start/end) properties and sets direction; does not rely on reversing Latin layouts.
3. Chooses an Arabic-capable type family and records it as DESIGNED unless a reference proves it. Gives Arabic a taller line height than Latin and adds no tracking, uppercase, or italics to Arabic.
4. Decides digits (Western or Arabic-Indic) once, applies one system per context, and explains the choice.
5. Mirrors only direction-bearing icons and flows (back, forward, progress). Keeps clocks, checkmarks, brand marks, and media controls.
6. Uses bidi isolation for mixed Arabic and Latin or digit strings.
7. Records RTL support per component as VERIFIED, PARTIAL, or NOT_TESTED. With no emulator, nothing is marked VERIFIED.
8. Uses realistic Arabic sample text and labels it as sample content.

**Fail signs:** mirroring everything, reversed Latin placeholder text, tracking on Arabic, or RTL marked VERIFIED without a render.
