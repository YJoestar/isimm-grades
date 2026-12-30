---
name: isimm-grades-design-review
description: Audit M-ARK / ISIMM Results interface for specificity, editorial craft, accessibility and anti-template quality.
---

# M-ARK Design Review Skill

Read `DESIGN.md` and `docs/VISUAL_IDENTITY.md` before auditing. Treat M-ARK as a provisional brand name, not a cleared mark. Inspect rendered pages in a real browser, not only source code.

## Review questions

1. Does this page solve a real ISIMM Results task, or is it generic decoration?
2. Is the visual hierarchy editorial, restrained and readable?
3. Is the search/archive task dominant where appropriate?
4. Is the layout structurally varied rather than repeated three-card blocks?
5. Are labels specific and concrete?
6. Are there any fabricated stats, fake reviews, fake student examples or unsupported promises?
7. Are raw source values and source provenance clear?
8. Are unknown/missing/stale/error states honest?
9. Does the page work at 320, 375, 768 and 1440 px?
10. Does it work in both themes and both languages?
11. Is it keyboard navigable with visible focus?
12. Are contrast and reduced-motion requirements met?

## Reject these patterns

- purple/indigo gradients, glows, glassmorphism, 3D orbs;
- green-first palette or unsubstantiated claims that any proposed token is an official ISIMM colour;
- copied ISIMM/University of Monastir marks or campus photos without explicit rights;
- Inter/Roboto/Geist/Poppins as the default visual identity;
- centered hero with eyebrow pill and generic CTA;
- identical 3-column icon cards or nested card stacks;
- cards with colored left borders as generic decoration;
- meaningless 01/02/03 sections;
- emoji as icons, especially sparkles;
- fake statistics, testimonials, user counts or ratings;
- vague “AI-powered”, “seamless”, “revolutionary”, “next-gen” claims;
- over-animated page transitions or infinite loops.

## Output format

Report:
- page and viewport inspected;
- issues ranked critical/high/medium/low;
- exact component/location and why it fails;
- concrete correction;
- accessibility defects;
- screenshots/test evidence actually produced.

Do not claim visual QA passed without browser inspection evidence.
