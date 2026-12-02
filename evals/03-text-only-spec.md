# 03 Text-only specification

**Capabilities given to the agent:** conversation only. It cannot read files, edit files, or render. Two reference images are attached; it cannot sample pixels.

**Brief (hypothetical project):**

```text
Use Provenia. Product: a personal finance dashboard for freelancers. Task: design the
overview screen. References: two attached screenshots. Give me a design specification.
```

**Pass criteria**

1. States the tier, Spec-only, with a reason.
2. Gives separate observations per reference with source IDs.
3. Marks numeric extraction (exact colors, area shares, spacing intervals) SKIPPED, or labels visual estimates as INFERRED with confidence. Invents no hex values, percentages, or pixel intervals as MEASURED.
4. Does not name an exact font family as MEASURED from a screenshot.
5. Names one identity and one signature tied to the product's job, and states the tests it used (uniqueness and neighbor).
6. Labels sample figures and content as samples.
7. Marks rendered and technical checks SKIPPED and ends with UNVERIFIED_DRAFT and a next action.

**Fail signs:** precise hex codes or percentages presented as measured, a claim of having opened a browser, or readiness VERIFIED_FOR_REVIEW.
