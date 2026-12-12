# Core measurement validation

These files contain actual command output from the core measurement task.
Windows used Node.js 26.6.0; Ubuntu used the already-installed Node.js 26.13.1
and Python 3. No packages or runtimes were installed for validation.

| Output | Command |
|---|---|
| `generator.log` | `node tests/fixtures/make-fixtures.mjs` |
| `tests-windows.log`, `tests-linux.log` | `node --test "tests/**/*.test.mjs"` |
| `check-windows.log`, `check-linux.log` | `node tools/check_repo.mjs` |
| `portable-linux.log` | `node tools/build_portable.mjs --check` |
| `contrast.log` | `node skills/provenia/scripts/provenia.mjs contrast "#1F6F5C" "#FFFFFF" --json` |
| `contrast-python.log` | `python3 skills/provenia/scripts/wcag_contrast.py "#1F6F5C" "#FFFFFF"` |
| `flat-first.log`, `flat-second.log` | `node skills/provenia/scripts/provenia.mjs measure-image tests/fixtures/png/flat.png --ref T1 --color a=10,10,40,40 --json` |
| `edge.log` | Same measurement command with `edge.png` |
| `determinism.log` | Equality assertion and SHA-256 of sorted, compact JSON for the two captured flat measurement arrays |

Linux validation used a temporary copy of the intended PR files, transferred
through a tar stream because this Ubuntu installation does not mount Windows
drives. The separate local discussion file `why-dont-we-follow-this.md` was not
included in that copy or in this implementation PR. Source files were not
patched for Linux validation. Runtime run-directory artifacts stayed temporary.

Both platforms run the unmodified checker from updated baseline `f2fc4bc`, where
the maintainer fixed its Windows path exclusion. Windows counts one additional
Markdown file because the separate local discussion file is present in that
checkout; the Linux validation copy contains exactly the intended PR files.
See the raw files for outcomes.

Non-PNG browser decoding is SKIPPED because the baseline has no browser image
adapter; the capability-skip path is tested. Device/browser rendering, hooks,
evals and clone comparison are NOT_RUN because they are outside this task.
