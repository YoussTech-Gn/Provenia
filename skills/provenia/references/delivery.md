# Delivery, failure conditions and final checklist (Parts E and F)

Read before writing the handoff.

## E. Delivery

Match the requested artifact and existing stack. Default to one self-contained HTML/CSS/vanilla-JS file only for a standalone browser-review prototype with no other specified format. Do not substitute HTML for a requested React/native implementation or change deployment scope merely to satisfy this default.

For a standalone review file include:

1. Product, brief, desired qualities, signature, and concise design-language statement.
2. Condensed observations, Rule Sheet, proof table, system/tokens, type/color/spacing/shape/depth references, and relevant component states.
3. Live demonstrations of implemented motion with purpose, preset, timing, trigger, replay, and reduced-motion behavior.
4. Required screens as a working prototype with IDs, names, modes, relevant state controls, and language toggles. Use device frames only if helpful; do not force ornament.
5. Audit results, inspection notes, limitations, sample-content disclosures, and authorized master content/proposed changes.

Keep review controls separate from product UI. For genuinely offline HTML, embed permitted assets/fonts and test offline; respect licenses. For a single-file deliverable, embed documentation and token metadata rather than requiring a separate MASTER.md.

If staged exploration was requested, deliver two or three key screens, their system and audit, then collect feedback. If complete implementation or continued work was authorized, finish that scope without an artificial approval stop. Treat feedback as a new constraint and revisit affected phases.

Handoff: state what changed, why it fits, what ran, and what remains unverified. Link the actual requested artifact using the supported delivery mechanism. Never substitute a confident summary for the deliverable or proof table. Keep the user-facing summary concise.

## Reject a verified delivery if any applies

1. Measurements, participant responses, provenance, or test passes were fabricated.
2. Unresolved UNKNOWN decisions, unexplained authored visual literals, or unlabeled sample content remain.
3. The output clones references, stitches incompatible fragments, or lacks product-specific identity.
4. Styling obscures the task, creates competing dominant actions, or makes critical content unreadable.
5. Motion lacks purpose, blocks tasks, jumps on reversal, breaks direction, or ignores reduced motion.
6. Components contradict the system without reasons, or required states/flows are missing.
7. Keyboard/touch/assistive access, destructive-action protection, or required locale behavior fails.
8. Product behavior changed without authorization or simulated functionality is presented as real.
9. Required rendering/technical checks failed or were skipped while the result is called verified.
10. The handoff hides limitations, omits proof, or claims universal accessibility/performance from limited checks.

Return to the responsible phase. If a dependency remains unavailable, label the result UNVERIFIED_DRAFT or BLOCKED and explain it. Never loop indefinitely or invent evidence to force a green checklist.

## Final checklist

- [ ] Intake resolved: scope, stack, languages, modes, and unchanged behavior recorded.
- [ ] References inspected separately; methods, uncertainty, and unseen states recorded.
- [ ] Rule Sheet and Design Language Spec distinguish observations from new decisions.
- [ ] Signature, identity, uniqueness, neighbor test, and reduction pass recorded.
- [ ] Tokens have provenance; reverse trace, hardcode scan, and representation parity checked.
- [ ] Required screens, content, interactions, recovery, and relevant states implemented.
- [ ] Motion has purpose, tokens, interruption, direction, and reduced motion, or is inapplicable.
- [ ] Keyboard/touch access, actual contrast pairs, responsive layout, text scaling, and required RTL checked.
- [ ] Actual render and appropriate technical checks inspected under recorded conditions.
- [ ] Failures, skipped checks, new choices, and stand-ins disclosed; readiness stated accurately.
- [ ] Requested deliverable provided; staged feedback requested only when that workflow applies.
