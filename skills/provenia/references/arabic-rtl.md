# Arabic and RTL (web and React Native)

Read for any Arabic, Persian, Hebrew or Urdu UI, or any mixed-direction text, on any surface. The two paragraphs under "Core rules" are Provenia v3.3 text and apply everywhere; AR-01…AR-14 apply to web and mobile; AR-15…AR-22 are specific to React Native and NativeWind.

## Core rules

**RTL:** Set language/direction and use logical properties. Mirror reading/navigation relationships and directional affordances where meaning requires it. Do not mirror everything: preserve logos, photos, embedded Latin text, numbers, media controls, maps, and chart semantics as appropriate. Decide progress/carousel/gesture direction per component. Use bidi isolation for mixed-direction text. Record VERIFIED, PARTIAL, or NOT_TESTED support per applicable component/motion path with caveats. VERIFIED needs a rendered check of that component; PARTIAL needs at least one executed check; a code read alone is NOT_TESTED.

**Arabic depth:** Choose Arabic type for the script, not only to match a Latin weight. Pick a family designed for Arabic and record it as DESIGNED unless a reference proves the family; check availability and license before naming one (for example Noto Sans Arabic, IBM Plex Sans Arabic, Cairo, or Noto Naskh Arabic for sustained reading). Arabic often looks smaller than Latin at the same size: compare optically and set size per script. Start body line height near 1.6–1.8 as a candidate and inspect it with diacritics. Do not add letter-spacing, uppercase, italics, or synthetic bold to Arabic, and do not stretch lines with justification or tatweel unless a reference does. Never split connected letters with per-letter spans, partial-word gradients, or tracking. Decide digits per product and locale (Western 0–9 or Arabic-Indic ٠–٩), use one system within a context, keep phone numbers, codes, and amounts consistent, and test mixed-digit strings under bidi isolation. Mirror an icon only when its direction carries meaning (back, forward, progress); keep playback, clocks, checkmarks, and brand marks. Test real Arabic strings with long words and diacritics, not Latin placeholders or reversed Latin text.

## Normative rules

Each rule names the static or rendered check that backs it. "Reviewer" means no script can decide it; record it as a reviewer assessment.

| ID | Rule | Check |
|---|---|---|
| AR-01 | Web: set `lang` and `dir` at the root; children inherit; use a local `dir` only for embedded opposite-direction content. Mobile: direction comes from the platform locale (AR-16), never from a prop on every view | `rtl-missing-dir`, `render-rtl-sentinel`, `mobile-rtl-not-applied` |
| AR-02 | Use logical properties and the framework's start/end APIs (CSS, Tailwind, React Native) | `rtl-physical-*`, `rtl-tailwind-physical` (web), `rtl-rn-physical`, `nw-physical-class` (mobile) |
| AR-03 | `direction: ltr` may order a layout, never Arabic text inside it | `render-rtl-ltr-leak` |
| AR-04 | No letter-spacing, uppercase transform, italic or synthetic bold on Arabic | `rtl-arabic-letter-spacing`, `render-arabic-typography` |
| AR-05 | Arabic body line height at least 1.5 (candidate 1.6–1.8), display at least 1.25; inspect with diacritics. These thresholds are DESIGNED defaults, configurable in `config.arabic` | `render-arabic-typography` |
| AR-06 | Use a family designed for Arabic and record it DESIGNED unless a reference proves it; confirm the platform actually renders Arabic with it (mobile: the family is loaded, AR-20) | `render-font-fallback`, `rtl-rn-font-gate` |
| AR-07 | Set size per script optically; compare Arabic and Latin at the same role | reviewer |
| AR-08 | Isolate mixed-direction runs with `<bdi>`, `dir="auto"` or `unicode-bidi: isolate`, not `display: inline-block; direction: ltr` | `rtl-bidi-unisolated` |
| AR-09 | Never put `ال`, `بال`, `لل` or `وال` directly before a Latin word; drop the article or rephrase | `rtl-arabic-article-latin` |
| AR-10 | One digit system per context (Western 0–9 or Arabic-Indic ٠–٩), decided per product and locale; format with `Intl`. On React Native with Hermes, confirm on a device that the `ar-u-nu-latn` / `ar-u-nu-arab` numbering extension is honoured before relying on it | `rtl-mixed-digits` |
| AR-11 | Mirror only direction-bearing icons and motion (back, forward, progress, carousels); keep logos, media controls, clocks, checkmarks and chart semantics | `render-rtl-mirror` (lead), `mobile-rtl-mirror`, `rtl-rn-directional-icon`, reviewer |
| AR-12 | Use Arabic punctuation (`،` `؛` `؟`) in Arabic sentences | `rtl-latin-punct` |
| AR-13 | No tatweel or justification stretching unless a reference shows it | `rtl-tatweel` |
| AR-14 | Test real Arabic strings with long words and diacritics; never reversed Latin or Latin placeholders | `slop-placeholder-proof`, reviewer |
| AR-15 | NativeWind: use logical classes `ms-` `me-` `ps-` `pe-` (and `start-`/`end-` insets only on the New Architecture, fact NW-02). Do not use `text-start`/`text-end`: they are dropped on native (NW-04); omit the alignment so `textAlign: "auto"` follows the text, or position the container with `self-start`/`items-start`. `text-left`/`text-right` are valid on native but force one side, so they are flagged as a lead on Arabic text. On NativeWind 4, `border-s-*`/`border-e-*` map to physical sides (NW-03), so check them on a device | `nw-physical-class`, `nw-text-start-unsupported`, `nw-text-align-physical`, `nw-start-end-inset-newarch`, `nw-border-inline-physical-v4` |
| AR-16 | Direction is a platform setting: keep RTL support on (`expo-localization` plugin `supportsRTL`, default true, or `android:supportsRtl`), declare the Arabic locale in `supportedLocales` for per-app language, read `I18nManager.isRTL` instead of assuming it, and never call `forceRTL` outside development (`allowRTL`/`forceRTL` take effect after an app restart) | `rtl-rn-supports-false`, `rtl-rn-force-in-prod`, `mobile-rtl-not-applied` |
| AR-17 | React Native's `left`/`right` styles swap in RTL today (`doLeftAndRightSwapInRTL` defaults to true), and an open RFC (react-native #59404) would remove the swap. Write `start`/`end` styles so the result is the same either way. `doctor` reads the installed React Native and reports the swap as an inferred or measured fact; never hard-code either behaviour | `rtl-rn-physical` (version-aware) |
| AR-18 | Mirror direction-bearing icons on native (chevrons, back arrows, progress) with `I18nManager.isRTL ? { transform: [{ scaleX: -1 }] } : undefined`; do not mirror logos, media controls, clocks or checkmarks | `rtl-rn-directional-icon`, `mobile-rtl-mirror` |
| AR-19 | NativeWind `rtl:`/`ltr:` variants are not reliable on native (NW-05). They may decorate, never prove RTL; prefer logical classes that need no variant | `nw-rtl-variant-native` |
| AR-20 | Arabic fonts in Expo: load them with `expo-font` or an `@expo-google-fonts/<family>` package (EX-02), register one family name per weight, never combine `fontWeight` with a custom `fontFamily` on Arabic text, and hold the first render (splash or gate) until the fonts are loaded. Read the installed package version; do not copy version numbers from this file | `rtl-rn-fontweight-custom-family`, `rtl-rn-font-gate` |
| AR-21 | Mixed-direction runs on native: keep Latin names, numbers and amounts in separate `Text` runs or wrap them in Unicode isolates (U+2068 … U+2069). React Native has no `<bdi>`; per-`Text` `writingDirection` is documented for iOS only and must be checked on a device. Never rely on `textAlign: "left"`/`"right"` for Arabic paragraphs | `rtl-rn-text-align-physical`, `rtl-bidi-unisolated`, `mobile-rtl-ink-edge` |
| AR-22 | RTL on a phone is proven only by a device run with the app in Arabic: mirrored layout (at least five key controls with a `testID`), Arabic ink on the right edge, nothing clipped at font scale 2.0. Expo Web in an RTL locale is `rn-web` evidence and does not count | `mobile-rtl-*`, gate rules for native evidence |

Fact IDs (NW-…, RN-…, EX-…) refer to `assets/data/nativewind-support.json`. A rule that depends on a fact applies at full certainty only for the package versions that fact lists; for any other installed version the finding is a lead.

## Rendered RTL checks

- **Sentinel.** Every block whose own text has three or more Arabic letters and that is at least half its parent's width must compute `direction: rtl` and must not be left-aligned. A single line of start-aligned Arabic must end within 2 px of the block's right content edge.
- **LTR leak.** No element with computed `direction: ltr` contains Arabic letters in its own text.
- **Typography.** On those elements: `letter-spacing` is normal or 0, `text-transform` is none, the style is not italic or oblique, and the line-height ratio meets AR-05.
- **Mirror (lead).** Flip `<html dir>` and compare positions of visible boxes of at least 24 × 24 px. Images, video, canvas, SVG, elements with their own `dir`, and `[data-provenia-no-mirror]` are excluded.
- **Mobile.** The RTL capture must differ from the baseline (`mobile-rtl-not-applied`); at least 80 % of five or more matched controls must sit at their mirrored position within 2 % of the screen width (`mobile-rtl-mirror`); Arabic paragraphs must hug the right edge (`mobile-rtl-ink-edge`). Matching needs stable identity, so give every key control a `testID`.

Until the render commands ship (see `scripts.md`), run these checks by hand in a browser or on a device, record how, and mark anything not run `SKIPPED`.

## Credits

The Arabic letter-spacing check, the `direction: ltr` leak and the Arabic-article-before-Latin rule follow Jamal Mohafil's arabic-design skill (MIT). The RTL sentinel check automates the manual sentinel in alMubarmij's arabic-rtl skills (MIT). Wording and thresholds here are Provenia's own.
