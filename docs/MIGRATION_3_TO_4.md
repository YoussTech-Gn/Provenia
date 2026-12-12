# Migration from v3.3 to v4

Version 4 splits the single v3.3 `SKILL.md` into a short `SKILL.md` and reference files loaded on demand. Every v3.3 heading has one row below. v3.3 sentences were moved word for word unless the "Notes" column says otherwise. `tools/check_repo.mjs` fails if a v3.3 heading ID is missing from this table.

`portable/PROVENIA.md` is the generated single-file build for tools that accept only one file.

## Headings

| v3.3 heading | v4 location | Notes |
|---|---|---|
| Title and mission | `SKILL.md` title and mission | "Read this entire file before starting" and "Keep this reusable skill in one file" removed (see below) |
| A0 | `references/foundation.md` § A0 | |
| A1 | `references/foundation.md` § A1; vocabulary table also in `SKILL.md` §1 | |
| A2 | `references/foundation.md` § A2 | |
| A3 | `references/foundation.md` § A3 | Attribution sentence added in 3.3.1 |
| A4 | `references/foundation.md` § A4 | |
| Part B introduction | `references/pipeline.md` § Design record | |
| B0 | `references/pipeline.md` § B0; short tier table in `SKILL.md` §2 | |
| Phase 0 | `references/pipeline.md` § Phase 0 | |
| Phase 1 | `references/pipeline.md` § Phase 1 | |
| Phase 2 | `references/pipeline.md` § Phase 2 | |
| Phase 3 | `references/pipeline.md` § Phase 3 | |
| Phase 4 | `references/pipeline.md` § Phase 4 | |
| Phase 5 | `references/pipeline.md` § Phase 5 | Artifact contracts added after it |
| C1 | `references/visual-craft.md` | |
| C2 | `references/motion.md` (full); shared numbers in `SKILL.md` `## C2. Motion` | Kinetia pointer from branch `kinetia-pointer` added to `motion.md`; React Native notes added |
| C3 | `references/ux-production.md`, except **RTL** and **Arabic depth** | |
| C3 **RTL** and **Arabic depth** | `references/arabic-rtl.md` § Core rules | Extended by AR-01…AR-22 |
| C4 | split item by item, see the next table | |
| D1 | `references/verification.md` § D1 | |
| D2 | `references/verification.md` § D2 | |
| D3 | `references/verification.md` § D3 | |
| D4 | `references/verification.md` § D4 | |
| D5 | `references/verification.md` § D5 | Honest limits and surfaces added after it |
| E | `references/delivery.md` § E | |
| F | `references/delivery.md` § Reject a verified delivery; one-line versions in `SKILL.md` §6 | |
| Final checklist | `references/delivery.md` § Final checklist | |
| Standards references | `references/sources.md` | Links became a table with IDs P01…; wording kept |

## C4 items

Each item lives in exactly one file.

| C4 item | v4 location |
|---|---|
| Forms | `references/ux-production.md` |
| Focus | `references/ux-production.md` |
| Touch/scroll | `references/web.md` |
| Safe areas | `references/ux-production.md` |
| Robust layout | `references/ux-production.md` |
| Browser details | `references/web.md` |
| Navigation/state | `references/ux-production.md` |
| Controls | `references/ux-production.md` |
| Performance | `references/web.md` |
| i18n | `references/ux-production.md` |
| Completeness | `references/ux-production.md` |
| Accessibility | `references/ux-production.md` |
| Responsive | `references/web.md` |
| Assets/naming | `references/ux-production.md` |
| Trust | `references/ux-production.md` |

## Sentences deliberately removed

| v3.3 sentence | Reason |
|---|---|
| "Read this entire file before starting." | Replaced by "Read this file, then only the references the routing table names for the current step." |
| "Keep this reusable skill in one file; generated project artifacts follow the user's requested format." | The skill is now split; the single-file form is the generated `portable/PROVENIA.md` |
| "Learn from the user's references, create ONE original design with the product's own identity, and support it with measurements and rendered inspection." | Reworded in the new mission to cover building in the existing stack and evidence-led claims |
| The "Contents" line and the Part A–F headings | Replaced by the routing table and the reference files |
