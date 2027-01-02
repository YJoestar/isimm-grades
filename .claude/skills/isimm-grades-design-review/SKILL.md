---
name: isimm-grades-design-review
description: Audit M-ARK / ISIMM Results interface for specificity, editorial craft, accessibility and anti-template quality.
---

# M-ARK Design Review Skill

Read `DESIGN.md`, `docs/VISUAL_IDENTITY.md`, `DECISIONS.md` (canonical decision log) and `RELEASE_CHECKLIST.md` (release gates) before auditing. Treat M-ARK as a provisional brand name, not a cleared mark. Inspect rendered pages in a real browser, not only source code.

## Review questions

1. Does this page solve a real ISIMM Results task, or is it generic decoration?
2. Is the visual hierarchy editorial, restrained and readable?
3. Is the search/archive task dominant where appropriate?
4. Is the layout structurally varied rather than repeated three-card blocks?
5. Are labels specific and concrete?
6. Are there any fabricated stats, fake reviews, fake student examples or unsupported promises? Exact source-derived document/numeric-mark counts are allowed when `summary.status === 'ready'` (`DECISIONS.md` D7); never flag those as invented. Note that the linked-name dashboard currently shows descriptive statistics (average, median, highest, lowest, `>= 10` and `< 10` counts) from numeric raw marks, which is an open owner conflict / release blocker (`DECISIONS.md` D6), not a visual fabrication.
7. Are raw source values and source provenance clear? Is the unverified, impersonable name-only association disclosed (`DECISIONS.md` D1, D3)?
8. Are unknown/missing/stale/error states honest?
9. Does the page work at 320, 375, 768 and 1440 px?
10. Does it work in both themes and both languages?
11. Is it keyboard navigable with visible focus?
12. Are contrast and reduced-motion requirements met?
13. Are unimplemented features (`DECISIONS.md` D11: PWA/push/in-app feed, Results Radar, issue reports, admin review queue/Drive sync UI) absent from UI copy rather than advertised as working?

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
- fake statistics, testimonials, user counts or ratings (exact source-derived document/numeric-mark counts are allowed when ready, `DECISIONS.md` D7);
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

Do not claim visual QA passed without browser inspection evidence. `DECISIONS.md` D12 and `RELEASE_CHECKLIST.md` record the current verification baseline and remaining visual/accessibility audit re-run.
