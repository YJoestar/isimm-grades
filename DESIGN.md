# DESIGN.md — M-ARK Art Direction (Provisional Brand)

This is the binding visual contract for implementation. Read `docs/BRAND_RESEARCH.md`, `docs/NAME_SHORTLIST.md`, `docs/VISUAL_IDENTITY.md` and `docs/PHOTO_REFERENCE_BOARD.md` before creating or changing interface visuals. For decisions resolved against the shipped code and for release gates, use `DECISIONS.md` (canonical) and `RELEASE_CHECKLIST.md`.

## Brand status and product context

- **Working name:** `M-ARK` — **provisional only; not trademark-cleared**.
- **Descriptor:** `ISIMM Results`.
- **Functional product name:** ISIMM Grades may remain in repository/package identifiers until the owner approves the working brand.
- **Independent status:** this is a student-built project, not an official ISIMM or University of Monastir service.
- **Primary promise:** find published grade records and inspect the original source without searching through nested Drive folders.

Do not make a public launch, buy a domain, print collateral or claim exclusivity using M-ARK until the name has passed the checks in `docs/NAME_SHORTLIST.md` and the owner approves it. If it is not cleared, use the neutral descriptor `ISIMM Results` while the owner chooses another name.

## Creative brief

**Brand adjectives:** architectural, precise, composed, local, dependable.

**Art direction:** *the campus record desk*. Translate observed ISIMM campus cues—white/pale facades, repeated architectural blue columns and rails, dark bilingual entrance signage, courtyard greenery and student activity—into a calm, highly legible academic records interface. These are photographic observations, not an official brand manual or measured official colour palette.

The result should feel like a carefully edited university publication and a reliable records tool. It must not look like a generic SaaS template, crypto dashboard, student social network, gaming product or imitation of the official institute website.

## Source-of-truth design documents

- `docs/BRAND_RESEARCH.md` — institutional/social research, naming collisions and limitations.
- `docs/NAME_SHORTLIST.md` — working name, descriptor, alternatives screened and clearance steps.
- `docs/VISUAL_IDENTITY.md` — wordmark, exact design tokens, typography, layout, UI composition and anti-patterns.
- `docs/PHOTO_REFERENCE_BOARD.md` — campus/student photo evidence and image licensing restrictions.

If this file and a brand document disagree, use `docs/VISUAL_IDENTITY.md` for visual tokens and this file for implementation constraints. Do not invent an official ISIMM logo or institutional brand rules.

## Visual rules

- Use architectural blue as the primary interactive colour; use cool limestone/paper and near-black ink as the foundation; use a restrained warm amber only as a small brand signature.
- Treat all palette values as **proposed M-ARK product tokens**, not official ISIMM colours.
- Use Space Grotesk for display/headings, IBM Plex Sans for interface/body, and IBM Plex Mono for identifiers/tabular values. Bundle or self-host approved font assets; do not depend on runtime font CDNs.
- Use a 4px spatial grid: 4, 8, 12, 16, 24, 32, 48, 64, 96px.
- Prefer 1px hairline borders, flat surfaces and 0–8px radii. Use shadows only where elevation has a clear interaction meaning.
- Use asymmetric, left-aligned editorial compositions. The product's real content—search, result rows, source details and status—must dominate.
- Use original SVG geometry inspired by campus architecture when a visual is needed. Campus photographs are research references only unless rights and permission are confirmed.
- Both light and dark themes are first-class. A theme switch must preserve contrast and semantic state clarity.

## Hard prohibitions

- Purple, indigo, violet or blue-purple gradients; gradient text; ambient glows; neon blur; glossy 3D orbs; glassmorphism.
- Inter, Roboto, Arial, Geist or Poppins as the visual identity default.
- Centered hero with a tiny pill/ALL-CAPS eyebrow; generic `hero → 3 cards → testimonials → pricing` landing page.
- Identical three-column icon-card rows, nested cards, coloured left-border cards, meaningless `01 / 02 / 03` sections.
- Lone italic-serif-word headline gimmicks, sparkle emoji, emoji navigation icons, fake browser frames or abstract blobs.
- Fake testimonials, student avatars, ratings, logos, invented stats/counts, class charts, academic progress charts or invented grades. Exact source-derived document and numeric-mark counts are permitted on Home when ready (`DECISIONS.md` D7); never invent or display unverified counts.
- Fake official university branding, copied ISIMM/University of Monastir logo, copied seal or unlicensed campus/student photos.
- Marketing filler and AI clichés: “delve”, “pivotal”, “vibrant”, “tapestry”, “seamless”, “revolutionary”, “next-gen”, “elevate”, “unleash”, “build the future”.
- Unnecessary em-dash prose, generic CTA copy, decorative widgets that do not help a student complete a task.

## Typography and content

- Headlines must be specific to published grade records and source lookup.
- Body copy is left aligned and kept around 60–75 characters per line where practical.
- Use tabular numerals for numeric grade strings, but never normalize away the original displayed source value.
- Preserve French accents and original student names/subject labels as source data; translate application UI only.
- EN and FR must be designed and tested as complete interfaces, not added as a late translation layer.
- Do not describe a name-linked account as verified identity, an official transcript or a private verified academic record.

## Interaction and motion

- Every interactive element must define hover, focus-visible, active, disabled, loading, empty, success and error states as applicable.
- Keyboard-only navigation must work. Focus must be visible and unobscured.
- Browser push and in-app notifications are not implemented (`DECISIONS.md` D11). If implemented later, ask for push permission only after the user explicitly enables notifications.
- Motion is functional: at most one orchestrated page-load reveal and one scroll-related behavior. Respect `prefers-reduced-motion`; no infinite loops or shimmer.

## Responsive and accessibility acceptance

Inspect rendered pages at **320px, 375px, 768px and 1440px**, in light/dark and English/French. Do not simply shrink desktop tables; use labelled, readable mobile result rows. No accidental horizontal overflow. Target WCAG 2.2 AA, including at least 4.5:1 normal-text contrast, keyboard navigation, accessible names, proper table semantics and non-colour-only status communication.

## Page composition

### Home / archive entry

Make the search purpose immediately clear. Use a left-aligned headline and a prominent search control with a programme/level browse path. An architectural line motif may provide identity. Do not use a stock campus hero photo unless permission is confirmed. Show exact source-derived document and numeric-mark counts only when `summary.status === 'ready'` (`DECISIONS.md` D7); never invent counts or freshness claims.

### Archive search

Prioritize search, filters and source-relevant metadata. Desktop can use a narrow filter rail and a result table; mobile should use a filter drawer and stacked, labelled rows. Empty states must distinguish “no matching result”, “not indexed”, “inaccessible source” and “index may be stale”.

### Student result view

Show only records associated with the Auth user's one active self-selected name candidate (`self_claimed_unverified`); selecting a new candidate revokes the previous selection, and multiple Auth users may select the same candidate. Label the association accurately as unverified and impersonable. Show source file/version/page on every result and preserve raw notation (`ABS`, blank, dash and `0` remain distinct). No coefficients, weighted averages, credits, rankings, percentiles, predictions, official decisions or fabricated progress. **Open conflict / release blocker (`DECISIONS.md` D6):** the dashboard currently computes descriptive statistics (average, median, highest, lowest, `>= 10` and `< 10` counts) from numeric raw marks only; these conflict with the owner's "no pass/fail" exclusion and await an owner decision in `RELEASE_CHECKLIST.md`.

### Results Radar (not implemented)

`DECISIONS.md` D11: no results activity feed or notification UI is shipped. If implemented later, use a restrained feed; notifications must not contain marks, student names, matricules or other identifying details, and show only new/changed document metadata the user is authorized to see.

### Admin

Compact, operational and calm. Prioritize sync runs, parser status, quarantined PDFs, duplicate candidates, review tasks, source versions and audit history. No vanity analytics. Admin access requires a permanent Supabase Auth user pinned in `ADMIN_USER_ID` (anonymous sessions denied) and no admin sign-in UI exists yet (`DECISIONS.md` D8); the admin review queue and Drive sync UI are not implemented (`DECISIONS.md` D11).

## Definition of done

1. Read the four brand documents above.
2. Inspect the rendered app in a real browser; source code alone is not visual evidence.
3. Test all four viewport widths, both themes and both locales.
4. Test keyboard, reduced-motion and all interaction states.
5. Run a contrast check on actual token combinations.
6. Confirm no unlicensed images, copied logos, fake data or unsupported institutional affiliation.
7. Remove generic/template residue before declaring a page finished.

Verification baseline and remaining gates are tracked in `DECISIONS.md` D12 and `RELEASE_CHECKLIST.md`; do not mark visual QA passed without browser evidence.
