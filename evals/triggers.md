# Trigger checks

Judge only from the skill's frontmatter `description`. Reading the description should make the agent load Provenia for the first list and not load it for the second. These are 10 and 12; extend them as real prompts show gaps.

## Should load

1. "Redesign our mobile onboarding using these three reference screenshots."
2. "Build a landing page for my bakery, here are sites I like."
3. "Make a design system for our dashboard from this Figma export."
4. "Audit this settings screen against our references and tell me what to fix."
5. "Create an Arabic RTL version of our app home screen with a distinct look."
6. "Turn these inspiration shots into a front-end prototype."
7. "Refine the spacing and typography of the checkout page to match this reference."
8. "Design an original identity for a focus timer app."
9. "Review whether this UI feels generic and propose a signature."
10. "Prototype a tablet layout from these wireframes and style references."

## Should not load

1. "Fix the null pointer in the login handler."
2. "Rewrite this product description to be shorter."
3. "Add an index to the orders table."
4. "Why does this build fail with a missing module error?"
5. "Translate this paragraph into French."
6. "Update the API endpoint from v1 to v2."
7. "Fix the typo in the footer."
8. "Write unit tests for the pricing function."
9. "Bump the version in package.json."
10. "Explain what a CSS grid is."
11. "The drawer jumps when I close it quickly." (motion interruption: Kinetia)
12. "Tune the spring on the bottom sheet in our Expo app." (gesture physics: Kinetia)

Note: a small visual tweak such as "make this button's contrast better" is a Lite-tier case, so it should load. Record any prompt where you are unsure and decide it with the maintainer.
