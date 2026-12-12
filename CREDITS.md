# Credits

Provenia is MIT-licensed and written by YoussTech. Version 4 was designed after studying the projects
below. Unless THIRD_PARTY_NOTICES.md lists a file, no code, prose or data was copied: Provenia
re-expresses ideas in its own words and code. Names credit influence and imply no endorsement.
Commits, licences and read dates are in [docs/sources.json](docs/sources.json) and
[docs/RESEARCH_LOG.md](docs/RESEARCH_LOG.md).

## Ideas adopted

- Impeccable, Paul Bakaus (Apache-2.0): surface-mode names; deterministic detector run outside the
  model; reporting only findings new since a baseline; narrowest-scope ignores with reasons.
- Taste Skill, Leonxlnx (MIT): a finish gate with one final status line; capped, reasoned waivers;
  zero-dependency browser control over CDP; "partly measured is never a pass".
- oil-ui, oil-oil (MIT): region statistics with percentiles on reference images; repeated-box rhythm;
  side-by-side comparison against a reference; text-masked screenshots.
- Anthropic frontend-design (Apache-2.0): calibration list of default AI design choices.
- interface-design, Damola Akinleye (MIT): one product signature; design memory across sessions.
- Emil Kowalski, emil-design-eng (MIT): the ease-out / ease-in-out pair used as candidate curves
  (values also in Matthew Lein's Ceaser, approximating Robert Penner's easing equations).
- extract-design-system, Arvind (MIT): computed-style extraction of a live site into tokens.
- screenshot-to-design-system, wuchengfei (MIT): read each control separately; never sample backgrounds.
- UI UX Pro Max, Next Level Builder (MIT): RTL support level as tested data; font licence records.
- viewport-audit, Jakub Krehel (MIT): widths from the project's own breakpoints; certain vs lead
  findings when no browser exists.
- arabic-design, Jamal Mohafil (MIT): Arabic letter-spacing ban as a check; `direction: ltr` leak;
  Arabic definite article before a Latin word.
- arabic-rtl skills, alMubarmij (MIT): the RTL sentinel check.
- Web Interface Guidelines, Vercel Labs (MIT): terse file:line findings.
- Expo skills (expo-design-system, expo-native-ui), Expo / 650 Industries (MIT): detect and extend the
  project's existing styling system before building one; three drift bands (healthy / drifting /
  systemic) over escapes per 100 source lines; a named list of AI-app tells in native apps;
  native idioms (semantic colours, Pressable, safe-area insets, scalable type).
- react-native-skills, Vercel Labs (MIT as declared in its SKILL.md and README; the repository has no
  LICENSE file): small React Native idioms (continuous corners, gap over margin, native modals).
- agent-device, Callstack (MIT): accessibility-tree snapshots instead of screenshots alone; optional
  controller for real devices and simulators.
- Android skills and Android CLI, Google (Apache-2.0): UI-tree JSON with bounds as primary evidence,
  screenshot as secondary; adb input conventions.
- swiftui-hig-skill, ozdemirburak and contributors (MIT): findings that cite a rule or say judgment;
  code-checkable / judgment / not-applicable coverage classes; SARIF gating.

## Mathematical and format definitions

- OKLab, Bjorn Ottosson: perceptual color coordinates and distance; mathematical definition only,
  implemented independently.
- W3C PNG specification: file structure, filters, sample formats and integrity checks; original codec
  and generated fixtures.
- W3C WCAG contrast definition: relative luminance, contrast ratios and accessibility thresholds;
  original JavaScript implementation cross-checked against the existing Python helper.

## Family

- Kinetia and Lumeni (YoussTech, MIT): shared status words and JSON envelope.
