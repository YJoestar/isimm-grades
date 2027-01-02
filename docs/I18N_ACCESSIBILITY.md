# English/French Internationalization and Accessibility

**Status note (2 January 2027):** Account-scoped i18n dictionaries are **NOT implemented** for `ProfileGradesDashboard.tsx` or `AdminImportClient.tsx` (they use inline EN/FR or English-only strings). Treat "English and French complete" as a target until those components are extracted; see `../DECISIONS.md` D11 and `RELEASE_CHECKLIST.md`.

## 1. Language policy

- English and French supported from the first release.
- Default language may be French based on ISIMM source-document context; ask/remember explicit user selection.
- Language selector visible and keyboard accessible.
- All navigation, controls, help, privacy notices, errors, empty states, admin labels and notification strings translated.
- No hard-coded UI strings in components.
- Use a typed i18n dictionary with compile-time missing-key detection where practical.
- Preserve exact source document terminology and source text. Do not translate subject labels or grade notations extracted from PDFs; provide translated interface labels around them.
- Avoid machine-translating marks, names or source text.

## 2. Suggested domain glossary

| English UI term | French UI term |
|---|---|
| Grade archive | Archive des résultats |
| Programme | Filière |
| Study level | Niveau d'études |
| Academic year | Année universitaire |
| Semester | Semestre |
| Subject | Matière |
| Assessment | Évaluation |
| Grade sheet | Relevé de notes / feuille de résultats (choose contextually) |
| Matricule | Matricule |
| Source document | Document source |
| Last synchronized | Dernière synchronisation |
| Records found | Résultats trouvés |
| Not found in indexed archive | Introuvable dans l'archive indexée |
| Source unavailable | Source inaccessible |
| Requires review | À vérifier |
| Absence | Absence |

Have a French-speaking ISIMM reviewer approve terminology before release. Do not translate institutional labels inaccurately.

## 3. Locale/date/number handling

- Use locale-aware formatting for UI timestamps.
- Preserve source grade notation exactly; don't rewrite comma decimals as dots in the visible original value.
- Do not parse a hashed/unreadable source date into a fabricated date.
- Use `Intl.DateTimeFormat` for known timestamps only.
- Ensure sorting/search normalization does not alter the stored source value.

## 4. Accessibility target

Target WCAG 2.2 AA.

- Semantic landmarks and heading hierarchy.
- Every input has a persistent label.
- No placeholder-only forms.
- Keyboard access for menus, dialogs, filters, tables, theme/language switch and push opt-in.
- Visible focus ring and no focus obscured by sticky headers.
- Announce async search results and validation errors to assistive technology.
- Accessible tables with proper header cells; on mobile, use semantic labelled cards or horizontally scrollable table with an accessible explanation.
- Status communicated through text/icon as well as color.
- 4.5:1 contrast for normal text; 3:1 for large text and applicable UI graphics.
- Touch targets sized comfortably and spaced.
- Respect `prefers-reduced-motion`.
- No automatic focus changes without user intent.
- Dialog focus trap/return behavior.

## 5. Responsive validation

Test at:

- 320px narrow phone;
- 375px common phone;
- 768px tablet;
- 1440px desktop.

Core archive search, filters, document detail and results table must be usable at all sizes. Do not simply hide filters or important metadata on mobile; redesign them compactly.

## 6. Theme

- Both dark and light themes.
- Detect system preference on first visit; allow explicit override.
- Persist theme preference locally.
- Test contrast separately in both themes.
- Avoid theme flash by applying preference before first paint.
- Do not rely only on color to distinguish statuses.
