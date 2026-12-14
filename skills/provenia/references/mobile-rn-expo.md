# Mobile pack: React Native, Expo, NativeWind

Read when `stack.kind` is `expo` or `react-native`. Arabic and RTL rules for React Native are AR-15…AR-22 in `arabic-rtl.md`. Version-dependent statements refer to fact IDs in `assets/data/nativewind-support.json`; always read the installed versions from the project instead of trusting a number written here.

## 1. Detect the stack before designing

Record from the project files, without running the app:

- `expo`, `react-native`, `nativewind` (and its engine: `react-native-css-interop` for v4, `react-native-css` for v5), `tailwindcss`, `expo-router`, `expo-localization`, `expo-font`, `react-native-reanimated`, `react-native-safe-area-context`, with installed versions (from `node_modules`, else the lockfile, else the declared range).
- The styling system in use: NativeWind, Unistyles, Tamagui, Restyle, twrnc, styled-components, or plain `StyleSheet`.
- The token files that already exist (`tailwind.config.*`, `global.css`, `theme.ts`, `colors.ts`, token JSON).
- Expo app config: platforms, `newArchEnabled`, `userInterfaceStyle`, plugins, and the `expo-localization` options `supportsRTL`, `forcesRTL`, `supportedLocales` (EX-01).
- NativeWind configuration: v4 expects `nativewind/babel` and `withNativeWind`; v5 expects `withNativewind` (lower-case w) and `@import "nativewind/theme"`. A mismatch with the installed major is a warning (NW-06).
- When the installed Expo or React Native is newer than every pair the installed NativeWind documents, record `unverified-pair`. It is a warning, not a failure: the device run is the real test.

`provenia.mjs doctor` does this automatically once it ships (see `scripts.md`).

## 2. Adopt before you build

An app that already has screens already has a styling system, declared or de facto. Extend that system in its own idiom: its names, its scale, its storage format. Never add a second system beside it. When only repeated literals exist, those literals are the input: derive tokens from the most frequent values and record each as MEASURED (from the source) or DERIVED.

With NativeWind as the primary system, `StyleSheet` is allowed only for what classes cannot express, and it reads the same token values. There is one theme entry point.

## 3. Token bridge (NativeWind primary, StyleSheet fallback)

- **NativeWind 4.** `tailwind.config.*` imports the values from a `theme.ts` (or the reverse), so classes and `StyleSheet` read the same numbers.
- **NativeWind 5.** The CSS `@theme` block in `global.css` is the source; a `theme.ts` mirrors it for `StyleSheet` and animation code.
- The same token name with different values in two sources is a blocking `token-parity` failure.
- A literal inside `StyleSheet.create` is allowed only when no token fits, such as a 1 px optical nudge, and it carries a comment explaining why.
- Dark mode: semantic tokens with light and dark values. Palette utilities such as `bg-white` or `text-black` without a `dark:` partner break dark mode when the project defines dark tokens.

## 4. Drift score

For each of colour, type, spacing, radius and shadow, count hard-coded escapes per 100 source lines. Below 0.5 is healthy; 0.5 to 2.0 is drifting; above 2.0 is systemic, meaning the token is missing or unused and the system needs fixing before the screens. The score is a progress signal for a migration, never a blocking check.

## 5. Native idioms

Each line is a condition a reviewer or the linter can observe, followed by the reason.

- Tappable elements use `Pressable`, not the legacy `Touchable*` components: one consistent press API with configurable feedback.
- Safe areas come from `react-native-safe-area-context`, navigation headers, or `contentInsetAdjustmentBehavior="automatic"` on scroll views, never from fixed top or bottom padding: notches and system bars differ per device.
- Screen titles live in the navigation header, not in a hand-placed `Text`: the platform header handles back navigation, large titles and accessibility.
- Spacing between siblings uses `gap` rather than margins on each child: one value to change, no doubled edges.
- Rounded rectangles that are not capsules use continuous corners (`borderCurve: 'continuous'`) where the platform supports them, so radii look native on iOS (`mobile-continuous-corners`).
- Shadows use the `boxShadow` style where the installed React Native supports it; the legacy shadow props and `elevation` are reported as leads (check whether `boxShadow` needs the New Architecture on the installed version).
- Numbers that change in place (counters, prices, timers) use tabular figures so they do not jitter (`opt-tabular-nums-missing`).
- Values a user may need to copy (codes, IDs, error text) are selectable.
- Screen size comes from `useWindowDimensions` and flex layout, not a one-time measurement that misses rotation and split screen.
- Text respects the system font scale. `allowFontScaling={false}` is a blocking failure; a `maxFontSizeMultiplier` below 1.3 is a lead. Containers that hold text do not have fixed heights.
- Touch targets are at least 48 dp on Android and 44 pt on iOS, measured on the rendered node, not the icon. `hitSlop` enlarges the touch area but not the node, so it lowers the certainty of the check rather than passing it.
- An icon-only `Pressable` has an accessible name (`accessibilityLabel` or `aria-label`).
- Inputs and the primary action of a form stay visible above the keyboard, and the first tap on a control is not swallowed by keyboard dismissal.
- Every screen that loads data shows loading, error, empty and content states, and never shows "empty" while the first load is still running.
- Each platform follows its own conventions: Material patterns on Android, Human Interface patterns on iOS. A floating action button or ripple on iOS, or hand-built iOS chrome on Android, is a tell.
- `Alert.alert` is for rare, irreversible confirmations, not routine feedback.

## 6. Mobile AI-app tells

Provenia's own list of patterns that make a native app look generated. Each is a lead, never a blocking failure; the fix is to return to Synthesize with a product reason.

| ID | Tell | Detected by |
|---|---|---|
| M-01 | A custom centred dialog used to pick or compose, where the platform offers a sheet or a pushed screen | reviewer |
| M-02 | Emoji used as interface icons | `slop-emoji-icons` |
| M-03 | A decorative gradient hero above the actual task | `slop-purple-blue-gradient` |
| M-04 | Navigation chrome rebuilt by hand (header hidden, title drawn as text) | `mobile-tell-custom-header` |
| M-05 | Every row and section in its own shadowed card, cards inside cards | reviewer |
| M-06 | A light-grey 1 px border on every container | `mobile-tell-wireframe-borders` |
| M-07 | One padding value on every axis and level | `mobile-tell-uniform-padding` |
| M-08 | The same press-scale feedback on every pressable | `mobile-tell-uniform-press-scale` |
| M-09 | A staggered entrance animation on every list on every visit | `mobile-tell-entrance-everywhere` |
| M-10 | A promotional onboarding carousel before the first useful screen | reviewer |
| M-11 | One platform dressed as the other | reviewer, with screenshot evidence |
| M-12 | Safe areas patched with magic margins | `mobile-safearea-magic-padding` |
| M-13 | Hard-coded white, black or grey that break dark mode | `nw-color-no-dark-pair`, token rules |
| M-14 | A full-screen spinner between states, or "empty" shown while loading | reviewer |
| M-15 | Inputs or submit buttons hidden behind the keyboard | `mobile-keyboard-unmanaged` |
| M-16 | Alerts used for routine, undoable feedback | `mobile-alert-routine` |

## 7. Device verification

A mobile deliverable reaches `VERIFIED_FOR_REVIEW` only with evidence from a real phone, an emulator or a simulator for every platform in scope. Expo Web (`rn-web`) evidence is labelled and capped; it never stands in for a device.

`render --target android` automates the protocol below. In E7, an A142 phone (API 37) captured two deep-linked screens at normal and enlarged text sizes and in dark mode. The original settings matched after the run. Arabic and RTL, locale writes, emulator coverage and other API levels remain untested in E7.

1. Select exactly one device. With several attached, pass `--serial`.
2. Read the device model, API level, fingerprint, screen size and density, and the installed app version. Provenia never installs, uninstalls or clears an app.
3. Save the current font scale, night mode and app locale before changing anything.
4. For each screen, capture a baseline (light, font scale 1.0, left-to-right locale), dark, each font scale (default 1.3 and 2.0), and the Arabic locale when the product has one. Open screens through deep links from `config.mobile.screens`.
5. Wait until the UI tree is stable (two equal captures); a screen that never settles is `SKIPPED`, never passed.
6. Save the UI tree (primary evidence) and the screenshot (secondary evidence), each with a SHA-256 hash.
7. Restore every saved setting, read it back, and report a failed restore with the exact command to fix it.

The checks cover target size, safe area, horizontal overflow, accessible names, font-scale overflow and lost labels, dark appearance, light and dark contrast, RTL application and mirroring, and Arabic ink position. Unreadable system bar insets, unresolved text pixels and unconfirmed font scaling are skipped. Position comparisons (mirroring, Arabic ink edge) allow 1 dp, at least 2 px, of rounding. The tree has no text size, so contrast below 3:1 fails, and contrast between 3:1 and 4.5:1 is SKIPPED as `text-size-unknown`. The tree exposes accessible bounds and text. It cannot show clipped pixels or how content outside the captured screen behaves. `gate --reverify` recomputes the checks from the saved artifacts.

For the opt-in RTL probe on older Android versions, `mobile.rtlDeeplink` must open a temporary Arabic state without storing an app preference. A single screen can use that URL directly. For multiple screens use a `{screen}` placeholder in the URL or set each screen's `arabicState` to its probe URL. The controller restores the original Force RTL setting when it changes it. Keep anything not run `SKIPPED`.

## Credits

The adopt-before-build rule, the three drift bands and the idea of a named list of native-app tells come from Expo's expo-design-system skill (MIT); the tells above, their names, wording and detection are Provenia's own. Small React Native idioms follow Vercel's react-native-skills (MIT as declared by its authors). Using the UI tree as primary evidence and the screenshot as secondary follows Google's Android CLI skill (Apache-2.0); accessibility-tree snapshots follow Callstack's agent-device (MIT).
