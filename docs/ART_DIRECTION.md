# M-ARK Art Direction

**Direction:** campus utility with personality, built on the owner-approved campus record desk identity.

## Product character

M-ARK should feel like a student-built tool that knows the awkward moment behind the task: a result has appeared somewhere in a Drive folder, and a student wants to find the exact document and check the source quickly from a phone. Keep the interface warm through direct language and human-scale details. Keep the record itself quiet, exact and easy to scan.

## Visual signature

Use the established architectural blue, cool paper and deep ink as working colors. Amber is a single locating mark. The signature move is a compact record-line motif: two upright campus-like strokes crossed by a row rule, with one amber marker. Use it at entry and in small state moments only. It must never compete with the actual archive or imply an institutional seal.

Space Grotesk carries page titles and short product labels. IBM Plex Sans carries interface copy. IBM Plex Mono is limited to raw marks, page references, hashes and other values where alignment helps. Keep the existing bundled fonts and approved light/dark token families.

## Composition and behavior

- Put the useful task near the top and keep primary actions visible on mobile.
- Give the archive and results pages a shared search/filter rhythm, then let the records set the density.
- Use open editorial sections for explanation, flat bordered surfaces for controls and restrained separation between records.
- On narrow screens, present each result as a labelled vertical record with the raw mark and source action easy to find.
- Keep source provenance adjacent to the information it supports.
- Use amber for a real new-document or brand-marker moment, never as a generic warning.
- Keep controls familiar. Motion is short feedback or spatial context, honors reduced motion, and never moves the data being read.

## Voice

Use English and French as equal product languages. Prefer specific labels such as “Search grade sheets”, “Open original PDF”, and “Name association not verified”. Explain that the project is independent and that a name claim is unverified where that choice matters. Do not use slang as a substitute for warmth.

## Guardrails

No official ISIMM identity, unlicensed campus imagery, fake records, activity counts, sync timestamps, academic calculations, performance judgments or marketing claims. Keep M-ARK provisional. Preserve the architecture, feature gates, Supabase boundaries and all source-value fidelity.

## Baseline audit

The local home page already has the approved colors, fonts, an original architectural motif, a direct archive search and an independence note. Its rendered 1440px first screen is legible, but the hierarchy reads as a generic records landing page: navigation floats between the brand and controls, the motif is detached from the search task, and the lower page falls into evenly repeated explanatory rows. The initial screen also gives no compact preview of how a student can move between archive browsing and account-linked results.

The results implementation already preserves raw marks and provides URL-backed search, sorting, pagination, detail expansion and responsive result cards. The main opportunity is a more distinctive and calmer record-first hierarchy, with the source action and actual mark receiving first-scan priority. Archive, auth, document details and account pages use separate compositions and need a consistent shell, spacing and mobile treatment. The account page correctly reflects disabled claim and notification features; the redesign must keep those honest states and not invent a working feed or linked records.

The baseline home was rendered locally at 1440px and 390px. A local development server was already running on port 3000. The initial capture shows no production-site inspection and no production-data access. Additional baseline captures should be treated as incomplete if browser automation cannot be recovered.
