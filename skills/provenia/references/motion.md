# Motion (C2, full text)

The shared numbers (curves, duration bands, sibling offsets) also appear in SKILL.md under `## C2. Motion`, where Kinetia reads them; that is the only heading with that name, so this file uses a different one. If the two ever differ, SKILL.md wins and this file is corrected.

## Motion rules (full text of C2)

- Give every animation a purpose: feedback, continuity, spatial explanation, state change, or an appropriate rare moment of delight. Remove purposeless motion.
- Match perceived weight, distance, and timing. Preserve continuity where feasible. Never use `scale(0)` as a default entrance; choose an origin consistent with the interaction, or no movement.
- Prefer no nonessential motion for typing, focus movement, high-frequency actions, and repeated keyboard navigation. Do not delay functional feedback. Rare expressive moments must remain optional and interruptible.
- Use named tokens. If no measured motion exists and motion is authorized, two candidate curves are `cubic-bezier(0.23, 1, 0.32, 1)` (ease-out) and `cubic-bezier(0.77, 0, 0.175, 1)` (ease-in-out). They are the pair published in Emil Kowalski's emil-design-eng skill (MIT) and match Matthew Lein's Ceaser approximations of Robert Penner's easeOutQuint and easeInOutQuart. Classify adoption as DESIGNED and inspect suitability; do not call them extracted reference motion.
- Specify any spring's engine, units, and stiffness/damping/mass or response/damping ratio. Optional names: snappy, smooth, heavy, playful. Instantiate only presets used. Do not transfer parameters between incompatible engines or infer overshoot from a static image.
- Candidate timing bands: micro-feedback 80–150 ms; small transitions 180–260 ms; sheets/screens 300–450 ms; rare nonblocking moments 600–1200 ms. Choose actual tokens deliberately. Keep routine feedback prompt; controls must not wait for an animation to finish.
- Faster exits around 60–70% of entrance duration and sibling offsets around 30–60 ms are starting points, not universal rules. Keep sequences brief and purposeful. Use one entrance per container unless independent motion explains a relationship.
- Use interruptible transitions/APIs for rapidly repeated state changes. Verify reversal from the current state; API choice alone proves nothing.
- Anchor popovers to their triggers. Track drags directly, respect limits, and preserve release velocity where supported. Provide visible alternatives to gestures.
- Restrict hover enhancements to `@media (hover: hover) and (pointer: fine)`. Optional press scaling around 0.96–0.98 needs justification and tokens; do not scale repeated text input.
- Keep idle motion absent unless it serves identity. If used, keep it quiet and suspend irrelevant effects.
- Prefer `transform` and `opacity`; justify/profile expensive properties. Avoid `transition: all`, routine layout-property animation, scroll fades on every section, text parallax, and scroll-jacking. Remove temporary `will-change` when no longer needed.
- Honor reduced motion for CSS, JS, and gesture animations with instant changes or restrained nonmoving feedback. Preserve information and progress semantics. Target smooth rendering; claim frame rate only after profiling the stated environment.
- For each animation ask: what changed, where, why, how often, with what apparent weight, interruption behavior, direction, and reduced-motion alternative? Unknown purpose means remove or redesign it.
- For detailed motion implementation and verification (interruption, springs, Reanimated, reduced-motion and RTL probes), use the Kinetia skill if it is available. These C2 numbers remain the shared source.

## React Native notes

- Reanimated `entering`/`exiting` and `withTiming` durations and easings are motion tokens like any other: name them and keep them in the token source.
- Honor the system reduced-motion setting on native too (for example `AccessibilityInfo.isReduceMotionEnabled` or the animation library's own reduced-motion hook), and give the same instant or nonmoving alternative.
- An entrance animation on every list item on every visit is a mobile tell (M-09 in `mobile-rn-expo.md`).
