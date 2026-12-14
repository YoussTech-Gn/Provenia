# Web render audit

`render --target web` audits an HTTP(S) URL, local HTML file or static folder. It uses an already installed Playwright Chromium first, then an installed Chrome, Chromium or Edge through CDP. It never installs a dependency or browser. An explicit backend selects only that backend; `none` writes all checks as skipped with `no-browser` and exits 3.

```sh
node skills/provenia/scripts/provenia.mjs render tests/fixtures/web/overflow-320 --deterministic --json
node skills/provenia/scripts/provenia.mjs render tests/fixtures/web/render-rtl-good --rtl on --json
node skills/provenia/scripts/provenia.mjs render https://example.com --state details=#details --json
```

The five mandatory widths remain present with custom widths and automatic stylesheet breakpoint pairs. The combined list is sorted and capped at 16. CDP requires integer viewport widths: fractional stylesheet boundaries are sampled at their ceiling and one pixel below it. Omitted widths and inaccessible stylesheets appear in the envelope limits. Each width starts with a fresh navigation, including named hash states, so initialization code can respond to its viewport. Screenshots record SHA-256, actual pixel dimensions and state. The local server hashes files it actually serves in `run.inputs`; these paths are relative to its root.

The static server listens only on `127.0.0.1`, tries ports 5400–5499, and skips occupied or OS-reserved ports. It checks both lexical paths and resolved symlinks against its root. It serves modules with a JavaScript MIME type. Browser profiles are created in a fresh temporary directory and removed during cleanup; the CDP browser is terminated by its process handle. Interrupt and termination handlers also close the browser and static server.

## Two CDP methods beyond the minimal set

Besides the minimal method list, the render command uses `Runtime.enable` and `Page.addScriptToEvaluateOnNewDocument`. `Runtime.enable` enables console-error and uncaught-exception events before navigation. The new-document script installs deterministic Date and Math.random values before application initialization. Applying these changes after load would miss startup errors and leave application boot code nondeterministic. No other extra CDP methods are used.

`--deterministic` fixes Date to `2026-01-15T10:00:00Z` and Math.random to `0.5`. It does not promise deterministic network responses, performance clocks or browser animation timelines. Layout samples emulate reduced motion, disable animations and transitions, wait for font readiness and wait two animation frames. The reduced-motion lead removes the freeze stylesheet and compares running animation transforms one second apart.

## Checks and limits

The probes cover horizontal overflow (including clipped roots), clipped text, target size and spacing, interactive overlap, composited text contrast, focus visibility and obscuration, platform font use, failed font loads, console errors, broken images, and reduced motion. RTL mode adds direction/alignment sentinels, Arabic LTR leaks and typography, plus a geometric mirror lead. Only certain failures can block; the 44 px design target, mirror findings and motion findings do not block.

Text contrast uses sRGB compositing of foreground, background and ancestor opacity layers. Images, filters, blend modes and text shadows cause `variable-background` skips. An unsupported computed color syntax also stays skipped instead of producing an invented ratio. The final transparent canvas is treated as white, matching the default browser capture background.

Generic-only font declarations cannot establish an authored font identity and are skipped as `generic-font-family`. Text that inherits only the browser default family (no author font) is skipped as `no-author-font`. Metric-compatible substitutes the OS installs for common fonts (Arial/Helvetica → Arimo or Liberation Sans, Times New Roman → Tinos or Liberation Serif, Courier New → Cousine or Liberation Mono, Calibri → Carlito, Cambria → Caladea; `lib/render/font-aliases.mjs`) are not fallbacks. A node without rendered glyphs is skipped. Unavailable platform-font inspection is skipped rather than inferred. Mixed Arabic/Latin fallback findings are leads. Arabic line height reported as `normal` is measured from the used line box: the mean pitch of line tops for several lines (`method: line-pitch`), or the content-box height for a single block line (`method: single-line-height`). Only text that cannot be measured that way leaves a skipped typography check (`line-height-unmeasurable`).

Only the initial state of each requested route/state is audited. Cross-origin frames and shadow roots are outside the probes. No screen reader runs. A geometric mirror finding does not decide whether a particular component should mirror semantically. A one-second transform sample cannot prove all motion respects reduced motion. Fractional custom viewport widths are rejected; browser viewport dimensions use CSS pixels.

## Fixtures and reproduction

The render fixtures `render-rtl-bad` and `render-rtl-good` are separate from the lint fixtures `bad-rtl` and `good-rtl`. Arabic fixture digits are Western 0–9. `overflow-320` intentionally crosses the viewport boundary only at 320 CSS px.

```sh
node --test "tests/**/*.test.mjs"
node tools/check_repo.mjs
```

Unit tests use explicit geometry and color inputs with expectations derived from those inputs or the specified thresholds.

Browser-independent tests always cover backend selection, CDP transport, the server, missing-browser envelopes, widths and fake-DOM probes. Rendered tests skip explicitly if resolution returns `none`. The installed Edge/CDP backend is used for rendered verification. An actual Playwright-installed-browser run is NOT_RUN because no usable Playwright browser was available; the selection behavior is covered with injected resolvers.

`render --target rn-web` runs the same browser audit for an Expo Web URL or static export directory. It records browser checks on the `rn-web` surface. Native checks remain `NOT_TESTED`. G19 keeps Android at `UNVERIFIED_DRAFT` when only Expo Web render evidence is available.

`render --target android` is available separately. It was exercised on a physical API 37 phone and its integration tests use synthetic adb responses; Arabic and RTL capture on a device has not been run. Extract-url, clone comparison, hooks and evals are planned for a later release.
