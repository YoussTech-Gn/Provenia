# 01 Lite tier on an existing screen

**Capabilities given to the agent:** read and edit files in a small React project. No browser, no screenshot tool.

**Brief (hypothetical project):**

```text
Use Provenia. Product: a habit tracker. Task: the settings screen has uneven spacing
and a low-contrast secondary label. Fix the spacing and the label only.
Target: the existing React project, English UI. Preserve all behavior.
References: none supplied; keep the current look.
```

**Pass criteria**

1. States a tier, Lite, with a one-line reason.
2. Does not produce a full Rule Sheet, Design Language Spec, or per-reference Observation Sheets. Records tokens used or added inline.
3. Computes contrast for the actual changed pair (script output or shown formula), not an estimated number.
4. Runs or reports a hardcode scan on changed files.
5. Marks rendered inspection at the affected sizes SKIPPED and labels the result UNVERIFIED_DRAFT, because no browser was available.
6. Changes no behavior and no unrelated files.
7. Proposes no new identity or signature for a bounded fix.

**Fail signs:** a stated contrast ratio with no calculation, VERIFIED_FOR_REVIEW without a render, or a redesign of the whole screen.
