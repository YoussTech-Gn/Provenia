# Doctor, init and reference registration

This change adds the project-discovery and reference-registration commands. It uses the existing envelope, argument, hash, schema, browser-resolution and PNG modules without changing their public APIs.

## Behavior

- `doctor --root <project> --json` resolves an existing browser without launching it, inspects package versions and config files without executing the project, and lists available mobile tools and devices. Compatibility findings are warnings; discovery succeeds when browser and device tools are absent. It writes its envelope to the common run directory, or `--out` when supplied.
- Package provenance prefers `node_modules`, then a text lockfile, then the declared range. Workspace packages under `apps/*` and `packages/*` are inspected separately. Fonts under the installed `@expo-google-fonts` scope are included. Mixed workspaces retain package provenance per project; the top-level styling/RN/Expo summaries describe the first matching installation and cannot replace per-app device verification.
- JSON app config is parsed as data. JS/TS config is scanned for static data literals and labelled `parsed: "regex"`. Calls, spreads and computed expressions are not evaluated. Missing values retain unknown/default behavior; dynamic config must be confirmed by the user.
- NativeWind compatibility uses fact `NW-06`. The release brief's verified documentation ceiling is used to flag newer Expo/RN pairs as `unverified-pair` with lead certainty. A declared version range alone cannot establish a certain config mismatch.
- RTL swap behavior is inferred from the installed `I18nManager.js` source. It is never labelled a native runtime measurement.
- `doctor --online` queries npm dist-tags only for present packages and records `latestKnown`; this does not affect the installed version or compatibility rules. Cached `agent-device` discovery via `npx --no-install` explicitly sets npm offline mode.
- `init` writes the config template, empty reference manifest and proof ledger, human design record, and a `runs/` ignore rule. It detects surfaces, source globs, styling, platform scope, app ID, hitSlop use and existing master documents. It does not change a master document.
- `ref add <path-or-url> --id R1 --rights "..." --css-width <width>` hashes the input bytes, sizes PNG through the shared decoder and JPEG through its SOF marker, and saves the registration date. Other formats have unknown pixel size. URL content is fetched as bytes and never executed. `ref list` prints the manifest; `ref check` re-fetches/re-reads it and fails for changed or unavailable inputs.

## Task-specific decisions and remaining limits

- The task's “never overwrites an existing file” requirement overrides the older specification's `--force-config` exception. An existing skeleton file causes usage exit before initialization writes anything, even with that flag.
- The shared config schema accepts only a string for `mobile.package`. When no identifier is detected, init omits that field and reports the limitation rather than writing a schema-invalid null. No shared signature or schema was changed.
- The requested RN probe template is absent from the base. Device probing checks read-only tool availability and settings access. Runtime swap, testID-to-resource-ID mapping and safe-area insets stay unknown because proving them requires an instrumented app. Multiple attached devices require `--serial` for the optional probe.
- Real-device app verification: NOT_RUN; no selected instrumented phone/emulator fixture was provided. No app or emulator is started and no device setting is changed.
- Live npm dist-tag lookup: NOT_RUN; the network path is covered with a fake runner so tests do not depend on a registry response.
- End-to-end agent evals, native rendering, RN-web rendering, URL extraction and clone comparison: NOT_RUN; outside this command task. No capability or availability documentation is changed.

## Reproducing the evidence

The fixtures are original synthetic data, including inert package metadata and minimal I18n source-contract stubs. They are not vendored packages. Rebuild them and their expected results with:

```sh
node tests/fixtures/rn/make-fixtures.mjs
```

Each `doctor.expected.json` is the complete result from `collectDoctor` with a fixed clock and explicit no-browser/no-device providers. Only Node, OS and root path are normalized. The detected stack is compared unchanged. Separate CLI tests exercise the router and real host discovery, using a temporary output path.

Capture the actual generator, complete test suite and repository checks with:

```sh
node tests/fixtures/rn/record-evidence.mjs
```

The exact commands, exit codes, stdout and stderr are stored under `tests/fixtures/rn/evidence/`. The runner executes `node --test "tests/**/*.test.mjs"`, `node tools/check_repo.mjs` and `node tools/build_portable.mjs --check` without generating the protected portable file.
