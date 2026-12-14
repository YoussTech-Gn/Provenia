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

## extract-url

`extract-url <url|file>` reads computed colours, font families, sizes, line heights, spacing and radii. Each measurement is `class: MEASURED` and `surface: web`. The envelope target is the URL with the query and hash removed. The run input is the saved HTML snapshot (`snapshot.html` beside the envelope) and its SHA-256. The command does not write `refs.json`. A URL that contains a username or password is a usage error and is not requested. With no browser, `extract-computed-styles` is `SKIPPED` (`no-browser`) and the process exits 3, the same reporting `render --target web` uses.

```sh
node skills/provenia/scripts/provenia.mjs extract-url tests/fixtures/web/extract-styles --breakpoints off --json
```

The browser test for that fixture was run on this machine with the installed Chrome. It checked that every measurement was `MEASURED` on `web`, that the six kinds were present, and that the snapshot hash matched the file. It did not record a separate numeric score.

## Clone guard

`render --compare-ref <id>` loads the PNG registered by `ref add`, renders the page at that reference's width (`cssWidth` when it is an integer CSS pixel width, otherwise the PNG pixel width), and compares the viewport screenshot with the PNG. The check id is `render-reference-clone`, `certainty: lead`. It is a non-blocking `FAIL` when the similarity exceeds the threshold, because the threshold is not yet calibrated on real pages (see below). A missing reference, a non-PNG, or a file whose bytes no longer match `refs.json` is a usage error. No browser skips the check with `no-browser`.

The similarity is `0.35 * palette + 0.65 * hash`. The palette term is `exp(-mean OKLab Delta E / 20)` between k-means families (`k=6`, seed 1, at most 20,000 sampled pixels). The hash term is `1` minus the Hamming distance of an 8×8 average hash of relative luminance, divided by 64. Pixels that are not fully opaque are composited on white before either term. The palette of an unrelated pair can be closer than a recolour, because neutral grays sit nearer a card's cream and white than a hue shift does. The hash is what separates the same layout from a different one. The threshold uses the combined score.

The three pairs under `tests/fixtures/clone/` are SYNTHETIC. `tests/fixtures/clone/make-pairs.mjs` draws them and says so in its header. They are not screenshots. The measured scores below are the stdout of:

```sh
node tests/fixtures/clone/make-pairs.mjs
```

```text
identical similarity=1 palette=1 hash=1
recolour similarity=0.8053098590642039 palette=0.44374245446915417 hash=1
unrelated similarity=0.4136253419952606 palette=0.6594652628436017 hash=0.28125
threshold=0.61
```

The threshold is 0.61, between the unrelated score 0.4136253419952606 and the recoloured score 0.8053098590642039. Identical is 1, so it fails the guard. The recoloured layout is above 0.61, so it fails too. The unrelated layout is below 0.61, so it passes. No live-page clone comparison was used to choose the threshold.

A check on real renders, run 2026-12-14 with Playwright Chromium at 390 × 844 on the six pages in `tests/fixtures/web` (`cloneSimilarity` on each of the 15 pairs): every pair scored between 0.886 and 1.000, above 0.61. These are small, mostly white documents, so this is not a calibration, but it shows that sparse light pages score above the threshold against each other. For that reason the check is a lead and never blocks the gate. It can become blocking only after a threshold is calibrated on real pairs: a reference and a genuine copy, and a reference and an original design for the same product.

`render --target android` is available separately. It was exercised on a physical API 37 phone and its integration tests use synthetic adb responses; Arabic and RTL capture on a device has not been run. Eval scenarios E7 and E8 are files in `evals/` and were not run. `gate --hook claude` and `gate --hook cursor` are available and stay off unless you copy a snippet from `skills/provenia/assets/hooks/`.
