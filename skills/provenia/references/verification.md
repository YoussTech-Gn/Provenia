# Verification (Part D), proof ledger and gate

How evidence classes, check statuses and delivery states are recorded and decided. When the Provenia scripts are available, `report` writes the proof table and `gate` decides the delivery state; quote the gate's last line verbatim. Without them, follow this file by hand and say so.

## D1. Proof table and status

Evidence class and test status are separate. Use PASS only for an executed check meeting a criterion; FAIL for an executed failed check; SKIPPED for an unperformed check with reason; NOT_APPLICABLE for a justified exclusion. Never count skipped work as passed.

Maintain this table for authored visual tokens and consequential decisions:

| ID / token | Value / unit | Class | Source / region / locator | Method / derivation / rationale | Used by | Check status |
|---|---|---|---|---|---|---|

Separate exact observations from approximate measurements. Count evidence classes truthfully. Resolve UNKNOWN implementation values; include justified DESIGNED choices rather than pretending none were needed.

**Illustration only. The values below are hypothetical and are not measurements from any real reference:**

| ID / token | Value / unit | Class | Source / region / locator | Method / derivation / rationale | Used by | Check status |
|---|---|---|---|---|---|---|
| `space.row` | 16 px | MEASURED | R1, crop A, three list rows | Three repeated intervals of 16 px at an assumed 1× screenshot; scale not confirmed, so the unit carries uncertainty | list rows | SKIPPED (render not yet inspected) |
| `color.accent` | #1F6F5C | DESIGNED | B1 (brand green) | Brand color adopted for primary actions; contrast against `color.surface` computed from the actual pair | primary button | PASS (computed ratio recorded in the audit) |
| `motion.press` | 120 ms | DESIGNED | C2 candidate band | No motion reference exists; chosen from the micro-feedback band | button press | SKIPPED (motion not played) |
| `type.display` | 28/34 | INFERRED | R1, heading crop | Size inferred from relative scale; family not provable from a screenshot | screen title | NOT_APPLICABLE until a font is chosen |

Exact contrast uses WCAG relative luminance: linearize each sRGB channel c (0–1) as c/12.92 when c ≤ 0.04045, else ((c+0.055)/1.055)^2.4; L = 0.2126·R + 0.7152·G + 0.0722·B; ratio = (L_lighter + 0.05)/(L_darker + 0.05). If the optional `scripts/wcag_contrast.py` from the Provenia repository and a shell are available, run it and record the output as the method. Otherwise compute by hand and say so. The result is MEASURED only for the exact pair supplied.

## D2. Reverse trace and hardcode scan

Select ten distinct values across type/color/space/shape/motion, or all if fewer exist; record the sampling method. Trace implementation → token → proof entry → source/rationale. Add missing entries and investigate systematic gaps.

Scan colors, dimensions, timing/easing literals, inline styles, SVG styling, framework arbitrary values, and JS/native animation constants outside the token source. Tokenize unexplained visual literals; permit documented structural/platform constants. Check parity between token representations.

## D3. Rendered inspection

- Open the actual current implementation in a browser/emulator/device and inspect the render, not only code or an accessibility tree. Record artifact version, environment, viewport/scale, and screen/state.
- For responsive web, test 1440, 1024, 768, 390, and 320 CSS px unless scope explicitly excludes some. For native targets, use specified device sizes/text scales and explain inapplicable web widths. Test intermediate widths where layouts change.
- At each size, inspect clipping, overflow, wrapping, alignment, targets, safe areas, sticky controls, and directionality. Test large text/zoom separately.
- Inspect computed styles, actual loaded fonts, representative token values, contrast pairs, and hit geometry. Antialiased screenshot text pixels are not the authored text color.
- Check runtime/console errors, assets, navigation, focus, forms, and state transitions. Play implemented motion and test rapid retrigger/reversal plus reduced motion.
- Test the normal 320 px layout. If testing the base layout is useful, use a temporary copy disabling only layout-breakpoint overrides. Preserve reduced-motion, forced-color, and necessary accessibility/capability rules; never delete all media queries from the deliverable.
- Keep permitted render evidence with viewport/state notes. Do not use generated mockups or unrelated screenshots as implementation proof.

If rendering is unavailable, mark those checks SKIPPED. Deliver only an explicitly UNVERIFIED_DRAFT when useful, with reproduction steps; do not claim production readiness or fabricate screenshots.

## D4. Consistency, identity, and UX

Audit hierarchy, palette/usage balance, spacing/optical exceptions, radii, depth, borders, icon vocabulary, materials, copy, motion presets, and relevant states. Recheck forbidden defaults, signature visibility, uniqueness, neighbor comparison, and reduction. Label visual judgments as reviewer assessments.

| Screen | Mode | Main task/action | Placement and target check | Language/direction | Relevant states | Findings / status |
|---|---|---|---|---|---|---|

Perform mistake and reachability walkthroughs. Call them heuristic reviews unless tested on target hardware. A real one-hand test needs a device/user; a real five-second comprehension test needs a participant and observed response. Never invent a stranger's answer or claim comprehension “in 3 seconds” from self-review.

Confirm required screens/states/languages are reachable, business logic is preserved, platform limits are honest, and sample content is labeled.

## D5. Technical checks and audit report

Run checks appropriate to the artifact: configured build/lint, main task/recovery flows, keyboard, locale formatting, contrast, token trace, and responsive render. For self-contained HTML, verify offline behavior and embedded assets. Do not impose offline HTML requirements on an existing application unless requested.

Record method/command, scope, expected condition, actual observation, status, and evidence location. Separate executed tests, manual inspection, and heuristic judgments. State performance conditions; never generalize one run to all users.

End the design record with:

1. Inspected scope and provenance counts; zero unresolved UNKNOWN implementation values for verified delivery.
2. PASS/FAIL/SKIPPED/NOT_APPLICABLE results with reasons and material limitations.
3. Inconsistencies fixed and remaining issues, severity, and affected screens.
4. New choices, adaptations, missing reference views, and stand-ins.
5. Readiness: VERIFIED_FOR_REVIEW, UNVERIFIED_DRAFT, or BLOCKED. VERIFIED_FOR_REVIEW requires applicable required checks to pass; it is not production certification.
6. Open questions, reproduction steps for blocked checks, and the next concrete action.

**Illustration only. This hypothetical report shows the shape, not a real result:**

1. Scope: Lite tier, one settings screen. Provenance: 9 values (4 MEASURED, 1 INFERRED, 1 DERIVED, 3 DESIGNED), 0 UNKNOWN implementation values.
2. Results: contrast on 6 changed pairs PASS; hardcode scan of 3 changed files PASS; render at 390 and 320 CSS px SKIPPED (no browser available); keyboard walkthrough SKIPPED.
3. Fixed: one raw `#fff` literal moved to `color.surface`. Remaining: none known; not tested at 1440 or 1024.
4. New choices: `motion.press` 120 ms (DESIGNED). Stand-in: placeholder avatar, labeled.
5. Readiness: UNVERIFIED_DRAFT, because required render checks were skipped.
6. Next action: run the 390 and 320 CSS px render pass, then repeat the keyboard walkthrough.

Fix failures before claiming a verified result. After changes rerun affected checks; do not repeat unrelated checks without a reason.

## Honest limits of the gate

The gate makes fabrication detectable and expensive, not impossible: an agent that can write files could forge an input and its artifact together. Reviewers should run `gate --reverify` themselves and check `refs.json` hashes against the files they supplied. A `VERIFIED_FOR_REVIEW` result is a review readiness state, not production, accessibility or performance certification.

Mobile limits:

1. An agent that can write files can forge a UI-tree JSON and a screenshot together. The device fingerprint and hashes make that visible to a reviewer who reruns the native render on their own phone; they do not make it impossible.
2. The UI tree is the accessibility tree, not painted pixels: opacity, clipped or occluded content can differ from it.
3. Contrast on native is estimated from screenshot pixels with a stated tolerance; gradient and image backgrounds are skipped, not passed.
4. Font scale is the system setting; iOS Dynamic Type categories and Android per-app text size are not modelled.
5. One device and one API level do not represent the Android fleet; the evidence records which one was used.
6. Source-hash binding cannot prove which JavaScript bundle the device ran.
7. React Native web (`rn-web`) shows how react-native-web paints the code, not how the phone does.
8. iOS needs macOS and a controller; without them iOS is reported as not tested or as a user scope decision, never as passed.

## Surfaces

Every measurement and check names the surface it came from: `web`, `rn-web`, `android` or `ios`. `android` and `ios` are native. A claim about a native platform is supported only by evidence from that platform. `render --target rn-web` audits an Expo Web URL or static export. G19 keeps native platforms at `UNVERIFIED_DRAFT` when the available render evidence is from Expo Web alone.

Android device evidence comes from `render --target android`. Its integration tests use synthetic adb responses and real-device acceptance is pending. `gate --reverify` recomputes Android checks from saved, hashed artifacts offline. iOS needs a separate device workflow or a recorded user scope decision.
