# M-ARK — Visual Identity and Art Direction

**Brand status:** provisional name and proposed product identity.  
**Descriptor:** ISIMM Results  
**Audience:** students across ISIMM preparatory, licence, engineering and master's programmes.  
**Language:** English and French.  
**Themes:** light and dark.
**Implementation alignment:** see `../DECISIONS.md` (D6, D7, D11) and `RELEASE_CHECKLIST.md` for current shipped behavior and unresolved gates.

## 1. Creative brief

**Brand promise:** published ISIMM grade documents become easier to find, inspect and follow, while every displayed record remains tied to its source.

**Brand adjectives:** architectural, precise, composed, contemporary, student-rooted.

**Visual idea:** *the campus record desk*. Take cues from the actual ISIMM campus environment—bright white architecture, strong blue structural elements, dark entrance signage and planted courtyards—and translate them into a refined academic records interface.

The result should feel like a considered university publication and a high-quality records tool, not a generic SaaS template, a student social network or an official institutional portal.

## 2. Research-to-design translation

Publicly indexed ISIMM campus imagery shows:

- white/light facades and open courtyards;
- clear cobalt/architectural-blue columns, gates and railings;
- dark entrance signage with high-contrast white typography;
- green trees and garden spaces;
- students, technical clubs, graduation and academic-industry events.

The public emblem image found on a third-party university directory is not sufficiently verified to be used as an official logo. A separate University of Monastir emblem seen in social photography is not the same thing as a confirmed ISIMM mark.

**Therefore:** use architectural blue and cool limestone/paper as the main design cues, with a small amber accent as a product-owned signal. This is an original M-ARK palette inspired by visible campus photography, **not** a claim about official ISIMM hex values.

## 3. Logo and mark concept

### Wordmark

Use `M-ARK` in uppercase. The hyphen is a deliberate part of the wordmark and can double as a record line or divider.

### Symbol

Create a custom geometric monogram built from:

- two upright strokes suggesting the repeated blue campus columns;
- one horizontal rule suggesting a row in a grade sheet or an archive record;
- one small amber square/dot suggesting the point/mark being located.

The mark must work at 16px, 24px, 32px, 64px and in monochrome. It should be recognizable without an enclosing shield or seal.

### Never do this

- Do not copy the ISIMM seal or University of Monastir emblem.
- Do not use the institute's initials in a way that implies official ownership or endorsement.
- Do not create a fake university crest, laurel wreath, graduation-cap logo or binary-globe cliché.
- Do not use an emoji as the brand symbol.

Use a visible but quiet footer note: **Independent student project · Not an official ISIMM service** / **Projet étudiant indépendant · Service non officiel de l’ISIMM**.

## 4. Proposed color system

These tokens are product recommendations. They are not sampled official brand values. Tune and contrast-test them in the rendered app before release.

### Light theme

| Token | Hex | Role |
|---|---|---|
| `--color-canvas` | `#F4F6F7` | Cool limestone page background |
| `--color-surface` | `#FFFFFF` | Main surfaces |
| `--color-surface-muted` | `#EAF0F4` | Quiet secondary surfaces |
| `--color-ink` | `#172B3D` | Main text, deep maritime ink |
| `--color-ink-muted` | `#536777` | Secondary text |
| `--color-on-ink` | `#F4F6F7` | Inverse foreground on deep ink surfaces |
| `--color-on-ink-muted` | `#C6D2DB` | Secondary foreground on deep ink surfaces |
| `--color-border` | `#D6E0E7` | Hairline dividers |
| `--color-brand` | `#245F88` | Architectural blue / primary action |
| `--color-brand-strong` | `#194968` | Hover and active brand state |
| `--color-brand-soft` | `#E3EDF4` | Tinted selections |
| `--color-accent` | `#D47A43` | Restrained amber/orange signature |
| `--color-accent-soft` | `#F6E9DF` | Accent background |
| `--color-success` | `#34745D` | Success only |
| `--color-warning` | `#96641F` | Warning only |
| `--color-danger` | `#A33B36` | Error/destructive only |

### Dark theme

| Token | Hex | Role |
|---|---|---|
| `--color-canvas` | `#0F1923` | Deep blue-black canvas |
| `--color-surface` | `#162431` | Main surface |
| `--color-surface-muted` | `#1D303E` | Secondary surface |
| `--color-ink` | `#ECF2F5` | Main text |
| `--color-ink-muted` | `#AABBC7` | Secondary text |
| `--color-on-ink` | `#0F1923` | Inverse foreground on light ink surfaces |
| `--color-on-ink-muted` | `#344C5C` | Secondary foreground on light ink surfaces |
| `--color-border` | `#314655` | Hairline dividers |
| `--color-brand` | `#78ACCE` | Accessible light blue action |
| `--color-brand-strong` | `#A2C6DE` | Hover / active brand state |
| `--color-brand-soft` | `#203B4D` | Tinted selection |
| `--color-accent` | `#E59A69` | Muted amber accent |
| `--color-accent-soft` | `#3A2B24` | Accent background |
| `--color-success` | `#83C2A5` | Success only |
| `--color-warning` | `#E2BB79` | Warning only |
| `--color-danger` | `#EF9B95` | Error/destructive only |

### Color rules

- Architectural blue is the primary interactive color; amber is a rare signature accent.
- Do not use blue-purple, cyan-purple or multi-stop gradients.
- Do not use amber for warning/error status; semantic state colors retain their standard meanings.
- Never communicate status with color alone.
- Avoid a green-first identity: the campus imagery supports green as a natural environmental cue, but blue is the stronger repeated architectural cue.
- Use solid surfaces and 1px borders instead of glows, translucent glass or stacked shadows.
- Store every color as a CSS variable. No component-level hardcoded hex values.

## 5. Typography

Recommended system:

- **Display / headings:** Space Grotesk — distinctive geometric character, used with restraint.
- **Interface / body:** IBM Plex Sans — clear at small sizes, credible for an academic tool and robust for English/French diacritics.
- **Identifiers / tabular values:** IBM Plex Mono — use only where monospaced alignment improves scanning.

Self-host or bundle fonts through the build. Do not depend on runtime third-party font requests. Confirm all required glyphs and French accents in the selected font files.

Rules:

- Use large, left-aligned page titles with strong type-scale contrast.
- Use tabular numerals for marks, identifiers and dates; display the original raw mark string unchanged.
- Avoid all-caps labels everywhere; reserve uppercase for short navigation or technical metadata.
- Avoid the lone italic-serif-word-in-a-sans-headline gimmick.
- Never default to Inter, Roboto, Arial, Geist or Poppins.
- Body copy remains left aligned, with a readable 60–75 character line length.

## 6. Layout system

- 4px base spacing scale: 4, 8, 12, 16, 24, 32, 48, 64, 96px.
- 1px solid hairline borders.
- Radius range: 0–8px; use 2px for compact controls, 4px for buttons/inputs and 6–8px only for genuinely grouped regions.
- No nested cards.
- Avoid a generic centered hero + three feature cards + testimonials formula.
- Use an asymmetric editorial grid with an intentional left edge.
- Desktop archive pages can use a compact side filter rail and a spacious results table.
- Mobile uses labelled stacked rows and filters in a drawer/sheet; never squeeze desktop tables into unreadable cards.
- The grade/result list is the main content. Do not fill empty space with charts, fake KPIs or decorative cards.

## 7. Page art direction

### Public landing / search entry

- Use a left-aligned headline that explains the exact use case, e.g. `Find the published result. Open its source.`
- Make the grade-document search the dominant interaction.
- Compose the page asymmetrically: editorial title and search panel on one side; a campus-architecture crop or original geometric illustration on the other.
- Add clear programme browsing without decorative icon-card grids.
- Include a short independent-project note and data-source explanation.
- Do not display **invented** document counts, student counts or sync claims. Exact source-derived document and numeric-mark counts computed from Supabase when `summary.status === 'ready'` are permitted on the home page (D7), subject to the data-protection gate.

### Search results / archive

- Search and filters sit above a compact, readable result table.
- Show document metadata and source freshness only when those values are available.
- Keep filenames, assessment labels and academic context readable; no oversized colourful tiles.
- Empty states should explain whether a result was not found, the index is incomplete or a source is inaccessible.

### Student-linked record view

- Emphasize source-linked rows, not decorative charts.
- Every mark has the source document and page.
- Label self-claimed data honestly; never use “verified transcript”.
- The shipped dashboard computes descriptive statistics from numeric raw marks of the selected candidate only (average, median, highest, lowest, >=10/<10 counts; D6). There is an **open owner conflict/release blocker** about whether threshold counts/averages are permitted at all; keep the presentation quiet and factual, with no coefficients, weighted averages, credits, rankings, percentiles, predictions or official academic decisions. Do not add grade trends or class analytics.

### Results Radar (NOT IMPLEMENTED — D11)

- Target: a restrained activity feed with date, document, programme and event type.
- One amber dot or rule may indicate a newly indexed item.
- Notifications must not expose student names or grade values on lock screens.

### Admin

- Dense, operational, calm.
- Target: prioritize review queues, parser status, source versions, ambiguous candidates and audit events. Only `/admin/import` with run/history/retry API routes is implemented (D11).
- Use text labels alongside status colours.

## 8. Photography and illustration

- Use ISIMM campus photographs as references for the mood, geometry and environment—not as free assets.
- Do not hotlink or copy photographs from LinkedIn, Facebook, Instagram, Plurielle, Radio Tunisienne or IEEE galleries into production without checking image rights and obtaining required permission.
- Avoid identifiable student portraits in the public landing page unless consent and usage rights are clear.
- If rights are unavailable, create original SVG linework inspired by campus columns, courtyard grids and paper/record geometry.
- Inside the application, real product UI and document records are stronger than decorative photography.
- No stock-photo student-with-laptop cliché, fake people or AI-generated campus images presented as real ISIMM photography.

See `PHOTO_REFERENCE_BOARD.md` for reference URLs, context and usage cautions.

## 9. Icons, controls and interaction

- Use a consistent thin-line icon family (Lucide is acceptable).
- No emoji icons in primary navigation.
- Buttons are flat, solid, and action-specific.
- Hover, active, focus-visible, disabled, loading, success and error states must be designed.
- Respect `prefers-reduced-motion`.
- Limit motion to a restrained entrance transition and one functional scroll behavior. No infinite animation.
- A theme switch and EN/FR language control must be easy to find, but should not compete with search.

## 10. Brand voice

- Calm, precise, student-aware and direct.
- Explain what the platform does, where data comes from and what it cannot confirm.
- Prefer concrete wording: `Search grade sheets`, `Open source PDF`, `New document indexed`, `Name selected — not verified`.
- Avoid exaggerated language, fake urgency, corporate jargon, AI buzzwords and marketing superlatives.
- English and French copy must be written naturally, not translated word-for-word where it sounds awkward.
- Never claim the platform is official, certified, complete or endorsed by ISIMM.

## 11. Responsive, accessibility and quality gate

- Inspect at 320px, 375px, 768px, 1024px and 1440px.
- Target WCAG 2.2 AA; verify text contrast, focus visibility, keyboard operation, labels, table semantics and non-colour status cues.
- Inspect both themes and both languages in a real browser at each key width.
- Check the brand in favicon/app icon sizes, browser tab, narrow mobile header, PDF/source detail and notification permission prompt.
- Run a visual audit after implementation; do not mark a page complete based only on source code review.

## 12. Anti-template rules

Ban:

- purple/indigo/violet gradients and gradient text;
- ambient glows, glossy 3D orbs and glassmorphism;
- Inter/Roboto/Geist/Poppins defaults;
- centered hero with all-caps eyebrow pill;
- identical three-column feature cards;
- colored left-border cards and nested cards;
- decorative 01/02/03 rows;
- emoji navigation;
- fake testimonials, invented statistics, fake ratings and invented student avatars;
- fake grade charts, invented averages and rankings (do not confuse fabricated figures with exact source-derived counts or the descriptive dashboard statistics tracked as an open owner decision in D6);
- generic copy such as “revolutionary”, “next-gen”, “seamless”, “elevate”, “unleash” and “build the future”.

## 13. Final design checklist

- [ ] M-ARK name remains marked provisional until owner approval and clearance.
- [ ] No visual asset implies official ISIMM ownership or endorsement.
- [ ] Campus photo inspiration is not reused without rights.
- [ ] Light and dark tokens are implemented consistently.
- [ ] Amber is restrained; blue is the primary interactive colour.
- [ ] Typography and numerical alignment are legible in English and French.
- [ ] No generic AI template residue remains.
- [ ] No invented statistics or fabricated counts appear (exact source-derived counts per D7 and descriptive dashboard statistics pending D6 owner decision are not “invented”).
- [ ] Every source/result state is honest and traceable.
- [ ] Keyboard, focus, reduced-motion and contrast checks pass.


## 9. Research photo synthesis

The strongest campus references are the courtyard with vivid blue columns against pale walls and the main entrance with a dark bilingual sign above a blue gate. This suggests a better digital identity than a generic green university palette: use blue for structure and actions, cool white/paper for open space, near-black ink for clarity, and a restrained amber marker for a grade-record point. Green remains a contextual/semantic colour, not the lead brand colour.

Use the original SVG symbol and typography for product identity. Do not place a campus photo behind the main search interface. If a licensed campus image is approved, use it as a small editorial photograph with natural crop and caption, not as a full-bleed stock-style hero. See `PHOTO_REFERENCE_BOARD.md` for references and permissions.

## 10. Contrast check baseline

The proposed core pairings were checked mathematically during specification: light ink `#172B3D` on light canvas `#F4F6F7` is approximately 13.37:1; muted ink `#536777` on that canvas is approximately 5.42:1; white text on primary blue `#245F88` is approximately 6.85:1. In dark mode, main ink `#ECF2F5` on canvas `#0F1923` is approximately 15.70:1; muted ink `#AABBC7` on canvas is approximately 8.99:1; `#78ACCE` against surface `#162431` is approximately 6.46:1. These checks cover only these specific pairs, not every component state; re-run a WCAG contrast audit on the rendered app and every interactive component before release.
