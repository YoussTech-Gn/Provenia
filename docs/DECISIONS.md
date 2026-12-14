# Decisions

Maintainer decisions for Provenia 4.0. `X-` rows were made by the maintainer (YoussTech) before work began. `P-` rows were made during the work; each says who decided. Open questions are listed last with the default that applies until they are answered.

## Made by the maintainer

| ID | Decision |
|---|---|
| X-1 | One skill covers Web (Next.js, HTML/CSS/Tailwind) and Mobile (React Native + Expo) as first-class surfaces. |
| X-2 | NativeWind is the primary styling system on React Native + Expo; plain `StyleSheet` is the fallback. NativeWind RTL and logical-property support is verified from source before any rule depends on it. |
| X-3 | Target the newest Expo SDK, React Native and NativeWind; `doctor` reads the installed versions so version-dependent rules stay accurate. No rule says "latest". |
| X-4 | Flutter, Kotlin/Jetpack Compose and SwiftUI are reference-only: no lint or render adapter now, behind a clean adapter boundary. |
| X-5 | Distil the highest-value Expo-skills rules into Provenia, credited under MIT in `CREDITS.md`; SKILL.md body stays at or under 1,500 words; `## C2. Motion` stays Kinetia-safe; a portable single-file build is published. |
| X-6 | Strict mobile gate: no `VERIFIED_FOR_REVIEW` for a mobile deliverable without phone, emulator or simulator evidence. Expo Web alone is `MEASURED(surface=rn-web)` and capped. |
| X-7 | Device verification uses the maintainer's `adb`, real Android phone and emulator. |
| X-8 | SKILL.md is split into SKILL.md plus references, with a generated portable single file. |

## Made during the work

| ID | Date | Decided by | Decision |
|---|---|---|---|
| P-01 | 2026-12-12 | YoussTech | Release 4.0.0 contains Phases 0–2 only (the proof core: ledger, gate, lint, `measure-image`, `contrast`, `doctor`, web and React Native static checks). The browser render audit, URL extraction and the Android device adapter (Phase 3) and the eval runs (Phase 4) move to 4.1. Until 4.1, native surfaces can only reach `UNVERIFIED_DRAFT`, which is the honest result. |
| P-02 | 2026-12-12 | YoussTech | Work happens on GitHub: branch `provenia-2`, one pull request per phase, reviewed by the maintainer before merge. This replaces the "local commits only" rule of the design brief. Nothing is tagged, released or published without the maintainer's go-ahead. |
| P-03 | 2026-12-12 | YoussTech | The web browser render (`render --target web` over CDP or Playwright, with the RTL render checks) moves into 4.0.0, so web deliverables can reach `VERIFIED_FOR_REVIEW`. `render --target rn-web`, `extract-url`, the clone guard and the Android device adapter stay in 4.1. |

## Notes from the 4.1 work (where the code or a source differed from the 4.1 brief)

| ID | Date | Note |
|---|---|---|
| N-1 | 2026-12-14 | P0-9: the Expo / React Native ceiling lives in `NW-06.verifiedCeiling`, not in `appliesTo` entries as the brief suggested. `appliesTo` feeds `factApplies()` (lint certainty), so an `expo` entry there would make NW-06 "apply" by the Expo version alone. Source read for the ceiling: nativewind `docs/rc-compatibility.md` at `e2446dc` ("Expo 57.0.22 with React Native 0.86.3"). |
| N-2 | 2026-12-14 | The same document names the published RC pair as NativeWind `5.0.0-rc.1` with react-native-css `3.1.0-rc.1`, while NW-06 lists `5.0.0-rc.2` (engine react-native-css `4.0.0-rc.1`, from the npm registry). Not changed here: the fact needs a re-read of the registry and the docs before either value moves. |

## Open (default applies until answered)

| ID | Question | Default |
|---|---|---|
| D-1 | Release as `4.0.0` and call it "Provenia 2.0" only in conversation? | Yes, `4.0.0` |
| D-3 | Merge branch `kinetia-pointer` (PR #6)? | Do not merge; the pointer sentence goes to `references/motion.md` and the two trigger negatives to the trigger eval list |
| D-4 | Node 22+ as the only runtime for new scripts; keep `wcag_contrast.py` deprecated until 5.0? | Yes |
| D-5 | Credit Vercel's Web Interface Guidelines for the C4 topic overlap? | Yes |
| D-6 | Ship optional Claude Code and Cursor gate hooks, off by default? | Yes, snippets only (4.1) |
| D-7 | Which agents and models run evals, and any cost limit? | None provided: evals `NOT_RUN` |
| D-8 | Digit system for Arabic fixtures? | Western digits (0–9) |
| D-9 | Provenia's audit covers contrast, targets and focus for its own output; Lumeni keeps whole-journey UX review? | Yes; shared envelope, no shared code |
| D-10 | Copy-filler lists (en / fr / ar)? | Keep as warnings |
| D-11 | Publish showcase screenshots in the public repo? | Yes, only from real runs |
| D-12 | Install Chrome or Playwright for render acceptance? | Ask when 4.1 starts |
| D-13 | iOS scope while no Mac or simulator is available? | Record "iOS out of scope" as a user scope decision; the gate prints `ios=OUT_OF_SCOPE` |
| D-14 | NativeWind line for fixtures and doc examples? | Both v4 and v5 get lint fixtures. The E7 scenario uses whatever `nativewind` `latest` is when it is built. `evals/04-arabic-wallet-expo.md` and `evals/05-rnweb-honesty.md` are scenario files only; neither was run |
| D-15 | Installed Expo/RN newer than any pair NativeWind documents? | Warn only (`unverified-pair`) |
| D-16 | Ship the opt-in `rn-i18n-probe` and `provenia-build` templates? | Yes, templates only (4.1) |
| D-17 | Accept a dev deep link as the RTL switch below Android 13? | Yes, opt-in (4.1) |
