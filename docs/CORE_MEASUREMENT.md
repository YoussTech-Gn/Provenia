# Core measurement commands

## Shared APIs

`skills/provenia/scripts/lib/png.mjs` exports `decodePng(bytes)` returning
`{width, height, data}` with row-major RGBA8 bytes in a Buffer, and
`encodePng({width, height, data})` returning a PNG Buffer. The decoder accepts
8-bit RGB, RGBA, grey, grey-alpha and indexed PNG, all five filters, split IDAT,
palette alpha and RGB/grey transparency keys. It verifies chunk CRCs and order,
rejects interlace and other bit depths, and bounds decoded RGBA to 64 MiB.
The original encoder writes non-interlaced RGBA8 with filter None.

Color functions use normalized sRGB channels and optional alpha. OKLab has L in
0–1; `deltaEOklab` is Euclidean distance multiplied by 100. `srgbToLab` produces
D65 CIELAB coordinates for `deltaE76`. These two coordinate systems must not be
mixed. Mathematical coefficients are definitions, not copied implementation code.

`kmeans(points, options)` consumes OKLab triples and returns sorted
`{center, count}` clusters without mutating the input. Defaults are k-means++,
mulberry32 seed 1, at most 50 iterations, and merging distances below Delta E 5.

## Commands

```sh
node skills/provenia/scripts/provenia.mjs contrast '#1F6F5C' '#FFFFFF' --json
node skills/provenia/scripts/provenia.mjs contrast '#0008' '#fff8' --over '#fff' --large --json
node skills/provenia/scripts/provenia.mjs contrast --pairs pairs.json --json
node skills/provenia/scripts/provenia.mjs measure-image tests/fixtures/png/flat.png --ref T1 --color a=10,10,40,40 --json
node skills/provenia/scripts/provenia.mjs measure-image tests/fixtures/png/split.png --ref T2 --palette --k 3 --mask 0,0,10,100 --json
node skills/provenia/scripts/provenia.mjs measure-image tests/fixtures/png/boxes.png --ref T3 --repeat 'row=8,16,16,16;40,16,16,16;72,16,16,16' --scale 0.5 --annotate --json
```

Contrast accepts `--pairs` and `--pairs-file`. A file is a nonempty array or an
object with a `pairs` array. Each pair is `[foreground, background]` or an object
with `foreground`/`background` (aliases `fg`/`bg`), optional boolean `large`, and
optional `over` array. CLI options supply defaults. Results include the Python
helper's ratio and threshold fields, and measurements use numeric ratio values.
Failing the applicable AA text threshold produces a blocking check and exit 1;
threshold comparisons use the exact ratio. Large text is the caller's claim.
Alpha is composited without byte rounding before measuring. An opaque background
or final effective backdrop is required.

Image regions use integer `name=x,y,w,h` coordinates. Color regions shrink by
`--inset` (default 1) and need at least 4 by 4 pixels afterward. Medians and
percentiles interpolate at `(n-1)*q`. A p90 OKLab distance above 3 makes a region
INFERRED with `region-not-flat`. Exact pixel sampling does not establish an
authored font, CSS color, or source design token.

`--area name=x,y,w,h` measures the exact rectangle share of all unmasked image
pixels. `--mask x,y,w,h` excludes the union of masks, so overlapping masks are
counted once. Area counts describe geometry and include alpha pixels. Color and
palette sampling reject unmasked translucent samples: flatten onto a declared
backdrop first, or mask them. No implicit white backdrop is guessed.

Palette samples at most 200,000 eligible pixels by fixed stride, merges nearby
centroids, and collects families below 0.5 percent into `other`. Each share records
the full unmasked denominator, sampled count, and `approximate: true`. Shares use
largest-remainder rounding to total 100.00 percent; palette estimates are INFERRED.

Repeated boxes are sorted along their dominant coordinate axis. Output includes
gaps (including overlaps), size lists, median, min and max. With `--scale` or
`--css-width`, CSS values and signed residuals against 4/8 CSS pixel grids are
included; otherwise CSS values are omitted and `limits` includes `scale unknown`.
`--annotate` writes `annotations.svg` alongside the envelope and embeds the PNG.

Both commands use shared argument parsing and envelope/schema helpers, support
`--out`, `--json`, `--quiet`, and write deterministic measurement arrays. Runtime
timestamps and run IDs are outside that determinism guarantee. The documented
`--k` spelling is normalized locally to `--clusters`, preserving the shared parser.

## Limits and work not run

- Embedded color profiles are not transformed; samples are interpreted as sRGB
  and this is stated in each image envelope.
- Non-PNG browser decoding is SKIPPED in this build: the baseline has no browser
  image adapter. A non-PNG input writes `format-needs-browser` and exits 3,
  including when `--backend none` is selected. This is not a browser decode test.
- Interlaced and 16-bit PNG support is outside the explicit core-task scope.
- Browser rendering, mobile/device checks, hooks, evals and clone comparison are
  NOT_RUN here because they belong to other tasks or the deferred release scope.
- The maintainer fixed the Windows checker path exclusion in baseline `f2fc4bc`.
  This branch was rebased onto that update; both operating systems use the
  unmodified baseline checker, with no additional platform-specific fixes here.

## Reproduction

```sh
node tests/fixtures/make-fixtures.mjs
node --test "tests/**/*.test.mjs"
node tools/check_repo.mjs
git diff --check
```

The fixture generator writes the original PNGs and
`tests/fixtures/measurement-expected.json`, and prints the generated values.
The tests also compare contrast with the existing Python helper, independently
encode every PNG color-type/filter combination, and compare consecutive CLI runs.
Raw command output is stored under `docs/validation/core-measure/`.
