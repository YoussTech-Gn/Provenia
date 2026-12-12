# UX and production details (both surfaces)

The parts of C3 and C4 that apply to web and mobile alike. Arabic and RTL rules are in `arabic-rtl.md`; browser-only production details are in `web.md`.

## C3. UX and direction

**Actions/reach:** Give each task one dominant next action. On mobile step-based flows, prefer a stable reachable action region accounting for safe areas/keyboards. On desktop or contextual surfaces, put actions with the content they affect. Do not force every primary action into the bottom third. Keep destructive actions distinct and prevent accidental activation.

**Targets:** Use ≥44×44 CSS px as this skill's preferred web touch target, with comfortable separation, commonly 8 CSS px. This is a design target, not WCAG's universal minimum. Use platform-appropriate units/guidance for native apps. Measure hit areas, not only icons.

**Reading:** Make title → key content → relevant action easy to scan. Use clear verbs. Candidate mobile defaults are body 16 CSS px and labels 12 CSS px, adapted for platform/script/scaling; these do not prove readability. Emphasize critical timer/status/price/error information. Provide accessible names for icons and visible labels where meaning is ambiguous.

**Journeys:** Write goal → entry → steps → exit → next action. Keep onboarding short; three steps is a useful target, not permission to omit essential setup. Request permissions when needed; explain denial and preserve useful paths. Keep auth minimal and compatible with password managers/paste. Derive navigation count from information architecture rather than forcing four or five destinations. Add search/select-all only when selection size/semantics justify them.

**Recovery:** State irreversible consequences before confirmation. Offer undo only when it truly reverses an operation. Never require hold-to-confirm without keyboard/assistive alternatives. Preserve input/progress on errors. Explain empty, loading, offline, permission-denied, and success states. Provide prompt interaction feedback and indicators for perceptible waits; timing claims require instrumentation. Disclose only what the current decision needs; avoid arbitrary choice-count limits and cross-screen memory burdens.

RTL and Arabic depth: see `arabic-rtl.md`.

## C4. Production details (both surfaces)

- **Forms:** Use semantic labels and correct `type`, `inputmode`, and autocomplete. Associate inline errors with fields. On failed submission, guide focus to an error summary/first invalid field; do not move focus on every keystroke or clear input. Warn about meaningful unsaved changes. Explain disabled submission and prevent duplicate requests.
- **Focus:** Never remove outlines without an adequate replacement. Maintain logical order and modal focus return. Keep focus visible above sticky controls. Implement modal dismissal and background inertness appropriately.
- **Safe areas:** Account for notches, home indicators, virtual keyboards, and browser viewport changes. Use `env(safe-area-inset-*)` where applicable.
- **Robust layout:** Address flex/grid intrinsic sizing, long strings, localization expansion, missing assets, image dimensions, and loading space. Do not conceal a broken layout with overflow clipping.
- **Navigation/state:** Reflect shareable tabs/filters/pagination in routes where appropriate. Keep private/transient data out of URLs. Preserve back navigation and unsaved progress.
- **Controls:** Prefer suitable native controls. Style a native `<select>` when appropriate; replace it only with semantic, keyboard, focus, and assistive parity. A styled UI is not a reason to discard native behavior.
- **i18n:** Use locale-aware formatting such as `Intl` on web. Test dates, units, currencies, names, mixed scripts, direction, and text expansion.
- **Completeness:** Cover relevant first-run, empty, loading, partial, error/retry, offline, success, disabled, denied-permission, long-text, narrow-screen, and large-text states. Justify exclusions.
- **Accessibility:** Check contrast, semantics, names, keyboard behavior, announcements, reading order, text scaling, and color-independent signals. Do not claim screen-reader testing from an automated audit alone.
- **Assets/naming:** Use a coherent icon vocabulary and suitable imagery. Label stand-ins and record provenance. Name tokens by intent, such as `surface-raised`, `accent-primary`, and `action-destructive`.
- **Trust:** Explain actual permissions and platform limits. Do not imply a prototype provides real device blocking, payments, authentication, persistence, pricing guarantees, or unimplemented capabilities.

Browser-only items (touch/scroll, browser details, performance, responsive widths): see `web.md`.
