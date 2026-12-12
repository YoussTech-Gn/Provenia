# Sources

Use current primary platform documentation during implementation. These sources support adopted rules; they do not count as inspection results. Keep the distinction intact: a source supports a rule; an executed check supports a result. Credited design ideas are listed in the repository's `CREDITS.md`, not here.

| ID | Source | Supports | Checked |
|---|---|---|---|
| P01 | [W3C: Contrast (Minimum)](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html) | Text contrast thresholds and the relative-luminance contrast formula | 2026-12-02 |
| P02 | [W3C: Non-text Contrast](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html) | Controls and indicators | 2026-12-02 |
| P03 | [W3C: Inline markup and bidirectional text](https://www.w3.org/International/articles/inline-bidi-markup/index) | Bidi isolation (AR-08) | 2026-12-02 |
| P04 | [W3C: Target Size (Minimum)](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html) | 24 × 24 CSS px floor | 2026-12-12 |
| P05 | [React Native: I18nManager](https://reactnative.dev/docs/i18nmanager) | RTL swap and `forceRTL` (RN-01) | 2026-12-11 |
| P06 | [React Native: Layout props](https://reactnative.dev/docs/layout-props) | Start/end props (NW-01, NW-02) | 2026-12-11 |
| P07 | [Expo: Localization](https://docs.expo.dev/versions/latest/sdk/localization/) | `supportsRTL`, `supportedLocales` (EX-01) | 2026-12-11 |
| P08 | Björn Ottosson, "A perceptual color space for image processing" (2020) | OKLab conversion | 2026-12-11 |
| P09 | Robert Penner's easing equations; Matthew Lein's Ceaser | Lineage of the C2 candidate curves | 2026-12-11 |
