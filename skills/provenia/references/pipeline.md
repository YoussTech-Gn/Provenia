# Pipeline: scope tier and phases 0–5

Part B of Provenia: the process from intake to audit, with each phase's gate.

## Design record

Maintain a compact design record containing intake, observations, extracted rules, synthesized decisions, tokens/provenance, and audit results. Use an existing project document when suitable. Embed the record for a one-file prototype; do not require companion files. Each phase consumes the preceding phase's output. Return to the responsible phase when a gap appears.

## B0. Scope tier

Choose one tier at the start of Phase 0 from the request and the available capabilities. State the tier and the reason in one line. The user may override it. When two tiers fit, take the larger. Move up a tier if the scope grows; never silently move down.

| Tier | Use when | Process |
|---|---|---|
| Lite | One screen, component, or bounded change in an existing product | Short intake (product, stack, unchanged behavior, constraints). Study only the supplied references, in brief notes. No separate Rule Sheet or Design Language Spec: record the tokens used or added inline. Proof entries only for new or changed values. Run contrast on changed pairs, the hardcode scan on changed files, and render inspection at the affected sizes |
| Spec-only | No file editing and no rendering, or the user asked only for a specification or critique | Deliver observations, rules, and a design specification. Mark rendered and technical checks SKIPPED and the result UNVERIFIED_DRAFT |
| Full | Multiple screens, a redesign, a new identity, or a design system | Every phase and every part of Part D |

A smaller tier shortens the paperwork, not the honesty rules. Part A, evidence classes, check statuses, and failure conditions 1, 8, 9, and 10 apply in every tier.

## Phase 0: INTAKE

Record:

1. Product, audience, primary job, and behavior that must remain unchanged.
2. Platforms, actual stack, target sizes, input methods, UI languages, and RTL. Detect the stack; do not replace it by preference.
3. Brand assets, required/forbidden colors and fonts, tone, asset rights, and anti-references.
4. Three to five desired qualities, later connected to concrete decisions. Treat emotional effects as intentions, not universal psychological facts.
5. Required screens, flows, states, content sources, and implementation depth.
6. Surface mode for each screen: Persuade, Operate, Read, or Experience.
7. Provisional signature direction tied to purpose; finalize after Study.
8. Refinement or redesign. Preserve identity for refinement. For redesign, identify visual traits to discard; retain useful behavior and content.
9. Existing master system, authorized edits, delivery format, and staged-review expectations.

**Gate:** Purpose, scope, critical constraints, and usable references or independent-design authorization are known. Summarize resolved intake; ask only remaining blockers. Do not require ritual approval of facts already supplied.

## Phase 1: STUDY

Produce a separate Observation Sheet for each reference:

- **Source:** ID, filename/URL, dimensions, crop, available color profile, and access limitations.
- **Layout:** visible columns, edges, gutters, alignment, density, leading element, repeated proportions. Keep screenshot pixels separate from CSS pixels; do not assume device scale.
- **Color:** sample flat UI interiors away from antialiasing/compression edges. Record coordinates and method. Separate UI, photography, illustration, gradients, and unknown regions. Distinguish rendered samples from authored/wide-gamut values.
- **Area share:** measure dominant color families or semantic regions, not every antialiased hex. State masks, clustering tolerance, denominator, and other/unknown remainder. Mark clustered percentages approximate and check the partition total. Never estimate percentages by looking.
- **Typography:** observe hierarchy, relative size, case, numerals, wrapping, and line structure. Claim exact family, weight, tracking, and line height only with adequate evidence; otherwise label inference/unknown.
- **Shape/depth:** measure visible silhouettes and edges. A screenshot rarely determines unique shadow blur/spread/opacity values; distinguish appearance from implementation parameters.
- **Spacing:** measure repeated intervals before proposing a base rhythm.
- **Motion:** inspect recordings/live behavior if available. Static images prove no duration, easing, spring, gesture behavior, or choreography.
- **Feeling:** give a labeled interpretation with specific visible causes; do not present opinion as a measurement.
- **Not seen:** hover/focus, motion, dark mode, other breakpoints, authenticated views, keyboard behavior, and any missing required state. One viewport is not responsive behavior.

If measurement tools/pixels are unavailable, mark numerical extraction SKIPPED and provide qualitative observations separately. Do not fill tables with invented precision.

**Gate:** Sources, methods, observations, and implementation-relevant unknowns are recorded.

## Phase 2: EXTRACT

Create a Rule Sheet with IDs and sources for:

- Spacing scale, candidate base, usage of each step, and optical exceptions.
- Type hierarchy, scale relationships, weights, tracking, line heights, numerals, and script-specific adjustments. Do not force a mathematical ratio onto an optical scale.
- Color roles, justified neutral/accent ramps, semantic colors, measured usage tendencies, and contrast targets.
- Shape scale and nesting. Use `max(0, outer radius − inset)` as an initial concentric-radius derivation, then inspect it.
- Depth levels, edge treatment, light direction where relevant, exact implementation values, and evidence classes.
- Required motion presets: purpose, timing, easing/spring model, repetition, interruption, reduced motion, and directionality. No motion is a valid system.
- Shared language, conflicts, chosen precedence, and product reasons. Do not average incompatible references.

**Gate:** Rules cover the initial key screen and its required states. Resolve gaps before styling.

## Phase 3: SYNTHESIZE

Create the Design Language Spec:

1. Resolve conflicts; distinguish extracted principles from new decisions.
2. Finalize the signature's name, appearance, function, location, and optional motion. A static signature is valid.
3. Define identity rules and forbidden traits.
4. Connect each desired quality to a visible choice and review criterion.
5. Run the **uniqueness test**: could a generic category prompt yield this plan? If yes, revise a meaningful product-specific decision and record why.
6. Run the **neighbor test**: would a neighboring brief receive this same palette/type/composition/signature? If yes, strengthen its connection to this product's job without arbitrary novelty.
7. Write: “The language extracted from the references is… The identity added for this product is…” Adapt the first sentence honestly for authorized independent design.
8. Define responsive behavior, component/state coverage, and directionality.
9. Create/update the authorized master or embedded design record. Scope screen overrides explicitly; never let them silently rewrite shared tokens.

**Gate:** Identity, tokens, states, behavior, and implementation plan form one coherent system.

## Phase 4: APPLY

- Build tokens → semantic components → initial key screen → render/inspect that screen → remaining requested screens. Run available lint/build checks appropriate to the project.
- Use surface mode to determine hierarchy; do not make every screen a marketing hero.
- Cover default, hover, focus, active, disabled, loading, error, and selected states where meaningful. Mark irrelevant states NOT_APPLICABLE with reasons.
- Keep action names consistent through flows. Use supplied content; label stand-ins and simulated backend actions. Implement usable navigation and recovery.
- Name each animation before coding. For sequences, record trigger, Lead/Support/Static roles, start/end states, offsets, interruption, reduced motion, and direction.
- Add missing values to the rules/tokens with provenance before using them.
- Run a reduction pass. Remove a purposeless element if one exists and record it. If none exists, say so; never add decoration solely to remove it.

**Gate:** Requested behavior exists or is explicitly labeled as simulation. Proceed to audit.

## Phase 5: AUDIT

Run Part D on the actual implementation. Fix failures and rerun affected checks. Code review is not browser inspection; self-review is not a user study.

## Artifact contracts between stages

When a shell and the Provenia scripts are available, each stage leaves an artifact in the project's `.provenia/` folder. A stage's gate passes only when its artifact exists. Without a shell, the same content lives in the design record in the response, and the result is at most `UNVERIFIED_DRAFT`.

| Stage | Artifact |
|---|---|
| Intake | `record.md#intake` and `config.json` (tier, locales, surfaces) |
| Study | One Observation Sheet per reference in `record.md`, plus `runs/*/measure-*.json` or `extract-*.json` |
| Extract | Rule Sheet rows, each citing a measurement ID or a `DESIGNED` rationale |
| Synthesize | A ledger entry in `proof.json` for every token |
| Apply | Code and token files listed in `config.tokens.files` |
| Audit | `lint.json`, `render.json`, `gate.json`, `report.md` |

`init` creates `.provenia/` and never rewrites an existing `DESIGN.md`, `PRODUCT.md` or `.interface-design/system.md`; it records their paths so they are read as existing masters (A3).
