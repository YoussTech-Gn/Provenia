# Scripts

One entry point: `node <skill>/scripts/provenia.mjs <command>`. Node.js 22 or newer, no npm dependencies. Every command writes a JSON envelope (`schema_version`, `tool`, `version`, `generatedAt`, `target`, `limits`, `run`, `surface`, `checks`, `measurements`) shared with Kinetia and Lumeni.

## Availability

Commands are listed with the release that ships them. A command that is not present in your copy of the skill has not shipped: do the step by hand as the references describe, and mark any check you could not run `SKIPPED`. Never write output that a command did not produce.

| Command | Purpose | Ships in |
|---|---|---|
| `scripts/wcag_contrast.py FG BG` | WCAG contrast ratio of one pair (Python standard library; kept for v3 users, superseded by `contrast`) | 3.3 (available) |
| `doctor` | Node, browser and device tools; project stack (`stack.kind`, styling system, versions, Expo config, React Native swap inference) | 4.0.0 (available) |
| `init` | Create `.provenia/` (config, refs, proof ledger, record) from the detected stack | 4.0.0 (available) |
| `ref add` | Register a reference with its SHA-256, pixel size and rights note | 4.0.0 (available) |
| `contrast` | Contrast of colour pairs; records MEASURED results for exact pairs | 4.0.0 (available) |
| `measure-image` | Colour, area share and rhythm from a reference image, with uncertainty; a non-flat region is downgraded to INFERRED | 4.0.0 (available) |
| `lint` | Static token, RTL, anti-slop, accessibility, motion and React Native / NativeWind rules; text, JSON or SARIF; baseline support; drift score | 4.0.0 (available) |
| `gate` | Decides `VERIFIED_FOR_REVIEW`, `UNVERIFIED_DRAFT` or `BLOCKED` per surface from the ledger and run artifacts. `--reverify` re-runs deterministic producers and replays saved Android artifacts offline. | 4.0.0 (available) |
| `report` | Writes `.provenia/report.md` with the proof table and check results | 4.0.0 (available) |
| `render --target web` | Browser render audit at several widths and RTL checks | 4.0.0 (available) |
| `motion --from <report.json>` | Imports a Kinetia motion report (`interrupt_probe`, `analyze_recording`, `slop_check`) as lead, non-blocking `motion-*` checks; `--surface`, `--source <file>` (edits make it stale), `--scope` | 4.1 (available) |
| `render --target rn-web` | Browser audit of a React Native web build. Native checks remain `NOT_TESTED`. | 4.1 (available) |
| `extract-url` | Computed styles of a live or built reference | 4.1 (planned) |
| `render --compare-ref` | Clone guard against a reference | 4.1 (planned) |
| `render --target android` | Native evidence through `adb` with settings restored. Integration tested against synthetic adb; real-device acceptance pending. | 4.1 (available) |

For Android, run `render --target android --root <project>` with the app already installed and the package and screen links configured in `.provenia/config.json`. Use `--serial <id>` when several devices are connected. The default envelope is `.provenia/native/<run-id>/render-android.json`.

`lint --profile visual-only` runs the token, anti-slop and NativeWind rules that are not mapped in `assets/rules/family-map.json`, plus the `opt-*` rules and `mobile-continuous-corners`, while the default profile `full` runs every rule.

## Exit codes

`0` ran with no blocking failure; `1` ran with at least one blocking failure; `2` usage error; `3` a required capability is missing (no browser, no device), envelope written with checks `SKIPPED`; `4` internal error. `gate` exits `0` for `VERIFIED_FOR_REVIEW`, `10` for `UNVERIFIED_DRAFT`, `11` for `BLOCKED`.

## The gate line

`gate` prints as its last line `PROVENIA GATE: <STATE> (pass <n>, fail <n>, skipped <n>, waived <n>)`, followed by ` surfaces: web=… android=… ios=…` when native surfaces are configured, and by ` motion=PASS|FAIL|NOT_TESTED` when `config.motion.required` is true (rule G21). Superseded runs (an older run of the same command, surface, target and `--scope`) are not counted and are listed in `gate.json` under `superseded`. Quote that line verbatim in the handoff.
