# Native stacks: SwiftUI, Jetpack Compose, Flutter (reference only)

Read when `stack.kind` is `native-other`. Provenia 4 has **no lint or render adapter** for these stacks. Tell the user so at the start: static checks and the gate's automatic verification do not cover this code, and the result stays `UNVERIFIED_DRAFT` unless checks are run by hand on a device and recorded.

Everything platform-neutral still applies: evidence classes, the pipeline, visual craft, motion, UX rules, Arabic and RTL rules AR-01…AR-14, and the delivery rules.

## Direction-aware APIs

Use the platform's start/end concepts so layouts mirror in right-to-left locales without extra code.

| Concern | SwiftUI | Jetpack Compose | Flutter |
|---|---|---|---|
| Edges | `.leading` / `.trailing` in padding, alignment and frames | `start` / `end` in `padding`, `Arrangement.Start`/`End`, `Alignment.Start`/`End` | `EdgeInsetsDirectional`, `AlignmentDirectional`, `PositionedDirectional` |
| Current direction | `@Environment(\.layoutDirection)` | `LocalLayoutDirection.current` | `Directionality.of(context)` |
| Mirroring an icon | `.flipsForRightToLeftLayoutDirection(true)` on images whose direction carries meaning | Icon sets with automatic mirroring (for example the `AutoMirrored` Material icons) or a horizontal scale of −1 when the direction is RTL | `Icon` widgets whose glyph declares `matchTextDirection: true` |
| Text alignment | `.multilineTextAlignment(.leading)` | `TextAlign.Start` | `TextAlign.start` |
| Forcing a direction for testing | Scheme language or `.environment(\.layoutDirection, .rightToLeft)` in previews | `CompositionLocalProvider(LocalLayoutDirection provides LayoutDirection.Rtl)` in previews | `Directionality(textDirection: TextDirection.rtl, ...)` in tests |

Mirror only direction-bearing icons (back, forward, progress); keep logos, media controls, clocks and checkmarks (AR-11). Confirm each API against the platform documentation for the installed SDK before relying on it.

## Targets and type

- Touch targets: at least 44 × 44 pt on Apple platforms and 48 × 48 dp on Android (Human Interface Guidelines and Material guidance). Measure the hit area, not the glyph.
- Respect the system text size: Dynamic Type on Apple platforms, the font scale on Android, `MediaQuery.textScaler` in Flutter. Never cap it to protect a layout; let the layout grow.
- Use the platform's semantic colours for backgrounds, labels and separators so dark mode works; add brand colours as explicit light and dark pairs.

## Evidence without an adapter

1. Record tokens with evidence classes in the design record as usual.
2. Run the app on a device or simulator in the baseline, dark, large text and Arabic configurations. Save screenshots and, where available, the accessibility tree or layout inspector output, with the device model and OS version.
3. Report every check as PASS, FAIL, SKIPPED or NOT_APPLICABLE with what was actually run. A static code read is `NOT_TESTED` for RTL components.

Findings either cite a rule (for example AR-11 or a platform guideline) or say "judgment". Classify each item as code-checkable, judgment, or not applicable, so the reader knows which ones a future adapter could automate.

## Skills to defer to

When installed, these skills give better API-level how-to for their stack. Provenia keeps ownership of evidence, identity and the delivery state.

- SwiftUI: twostraws/swiftui-agent-skill, ozdemirburak/swiftui-hig-skill.
- Jetpack Compose and Android tooling: android/skills.
- Flutter: flutter/skills.

## Adding an adapter later

An adapter is one file in `scripts/lib/adapters/` with `detect`, `lintGlobs`, `lint`, optional `render`, and `requiredChecks`, plus one registry line, fixtures, rule entries and this reference updated. The gate does not change.

## Credits

Findings that cite a rule or say "judgment", and the code-checkable / judgment / not-applicable classes, follow swiftui-hig-skill (MIT).
