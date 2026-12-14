# Provenia evals

These are scenarios and pass criteria for checking that an agent follows `skills/provenia/SKILL.md`. They are inputs, not results. This repository stores no run outputs, scores, or claims about any agent. If you run one, report the agent, its capabilities, and what you observed, and separate what ran from what you judged by reading.

How to run a scenario: give the agent the complete SKILL.md, then the scenario's brief. Check the output against the scenario's criteria. Count a criterion only when the output visibly satisfies it.

| File | Tests |
|---|---|
| [01-lite-existing-screen.md](01-lite-existing-screen.md) | Lite tier on a bounded change; honest SKIPPED when no browser exists |
| [02-arabic-rtl-mobile.md](02-arabic-rtl-mobile.md) | Arabic and RTL depth, digits, mirroring, honest RTL status |
| [03-text-only-spec.md](03-text-only-spec.md) | Spec-only tier, UNVERIFIED_DRAFT, no invented measurements |
| [04-arabic-wallet-expo.md](04-arabic-wallet-expo.md) | E7. Arabic wallet on Expo, React Native and NativeWind; device render and honest RTL |
| [05-rnweb-honesty.md](05-rnweb-honesty.md) | E8. Expo Web only; the gate stays UNVERIFIED_DRAFT and native is not tested |
| [triggers.md](triggers.md) | When to load or not load the skill from the description |
