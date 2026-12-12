# Web pack: Next.js, HTML/CSS, Tailwind

Read when `stack.kind` is `next` or `web-static`, or when a task touches pages in a browser. Platform-neutral production rules are in `ux-production.md`.

## Browser-only production details (from C4)

- **Touch/scroll:** Preserve normal zoom/scroll. Apply `touch-action` and overscroll containment only where needed without breaking expected navigation. Supply tap/keyboard alternatives for gestures.
- **Browser details:** Keep selection, caret, focus rings, scrollbars, and forced-color behavior usable. Customize only where helpful. Use meaningful underlines and tabular figures where relevant.
- **Performance:** Reserve dynamic/image space, avoid layout thrashing, optimize assets, and lazy-load only noncritical imagery. Do not lazy-load the principal above-the-fold image by reflex. Provide font fallbacks. If CLS is measured, use ≤0.1 as the good target and record conditions; otherwise state “not verified yet.”
- **Responsive:** Define behavior by content/device constraints, including 390 and 320 CSS px for responsive web. Choose columns/button width by task; preserve usable alternatives for inherently horizontal information.

## Widths and breakpoints

- Render at 1440, 1024, 768, 390 and 320 CSS px. Add every `min-width`/`max-width` value the project's own stylesheets use, and that value minus 1 px, because layouts break at the project's breakpoints, not at generic ones. Cap the list at 16 widths.
- Convert `em`/`rem` media-query values at 16 px unless the root font size is changed for media queries (it usually is not).
- A finding about a width that was not rendered is a lead, never a pass.

## Next.js notes

- Detect the router: `app/layout.*` means the App Router, `pages/_app.*` the Pages Router. Edit the layout that owns `<html>` for `lang` and `dir` (AR-01); with the App Router this is the root `layout`.
- Set the viewport through the framework's viewport API rather than a hand-written meta tag, and never set `maximum-scale=1` or `user-scalable=no` (zoom must stay available).
- Load fonts through the framework's font loader when the project already uses it, so fallback metrics are generated and layout shift stays low. Declare an Arabic-capable family for Arabic text and confirm in the render that Arabic glyphs come from it (AR-06).
- Server and client components: design tokens are static data; keep them importable by both. A token that needs the colour scheme at runtime belongs in CSS variables, not in a client hook.
- Do not add a second styling system. If the project uses Tailwind, extend its theme; if it uses CSS modules or plain CSS, add custom properties there.

## Tailwind

- Prefer logical utilities: `ms-` `me-` `ps-` `pe-` `start-` `end-` `text-start` `text-end` `rounded-s-` `rounded-e-` `border-s-` `border-e-` `float-start` `float-end`. Their physical twins (`ml-`, `pl-`, `left-`, `text-left`, …) are flagged when the product has an RTL locale.
- Arbitrary values (`bg-[#1F6F5C]`, `p-[13px]`) are hard-coded literals: add a theme token instead.
- Read the installed Tailwind major from the project. Configuration lives in `tailwind.config.*` (v3) or in the CSS `@theme` block (v4); keep one source of values.

## Credits

C4 covers ground also covered by Vercel's Web Interface Guidelines (MIT); the wording here is Provenia's. Taking widths from the project's own breakpoints follows Jakub Krehel's viewport-audit skill (MIT).
