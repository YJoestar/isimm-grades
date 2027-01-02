# ISIMM Grades — Architecture Decision Log (template)

`DECISIONS.md` is the canonical, living decision log aligned with the shipped code; `RELEASE_CHECKLIST.md` tracks release gates and open blockers. This file is a starting skeleton for recording new decisions, not a second source of truth—do not duplicate or contradict `DECISIONS.md`.

## ADR-001: Supabase + Vercel

- **Status:** Owner-selected.
- **Decision:** Next.js + TypeScript on Vercel; Supabase PostgreSQL/Auth.
- **Region target:** Supabase Paris (`eu-west-3`) + Vercel Paris (`cdg1`) was the initial latency target, pending legal/transfer approval and latency validation. The linked project `etqhlnkvhyafyrlmroez` is in `eu-west-1` with three migrations applied (`DECISIONS.md` D9).
- **Reason:** Owner-selected, integrated Auth/Postgres and free-tier-first deployment.
- **Risks:** international data processing, free-tier pause/quotas, Vercel Hobby non-commercial restriction.

## ADR-002: Name-only anonymous session and name self-claim

- **Status:** Shipped; privacy/legal release gates remain unresolved (`DECISIONS.md` D1, D3, D4, D5).
- **Decision:** Public bounded name search (`/api/names/search`, no Supabase session required) over names extracted from PDFs; explicit candidate selection starts/reuses an anonymous Supabase Auth session and stores one active `self_claimed_unverified` claim via a hardened `SECURITY DEFINER` RPC deriving identity solely from `auth.uid()`. Selecting a new candidate revokes the previous; multiple Auth users may claim the same candidate. No email/password student signup or sign-in flow (`/sign-up` redirects to `/sign-in`).
- **Student verification:** none; a name is not a credential or identity proof.
- **Risk:** anyone who knows a listed name can select it; RLS and RPCs do not prove identity. The browser-bound session cannot be recovered by name across devices. `NAME_CLAIM_ENABLED` / `PDF_ROW_EXTRACTION_ENABLED` are inert for live name routes; real candidate names are already in the linked project.

## ADR-003: Standard PDF format

- **Status:** Owner-confirmed.
- **Decision:** one primary parser profile `ISIMM_STANDARD_GRADE_SHEET_V1`; retain structural validation and quarantine deviations.

## ADR-004: Grade calculations and descriptive statistics

- **Status:** Open conflict / release blocker (`DECISIONS.md` D6).
- **Decision:** no coefficients, weighted averages, credits, rankings, percentiles, predictions or official academic decisions. The linked-name dashboard currently computes descriptive statistics (average, median, highest, lowest, `>= 10` and `< 10` counts) from numeric raw marks only; these conflict with the owner's "no pass/fail" exclusion and earlier absolute statistics bans. Confirm with the owner whether to keep or remove them before release; see `RELEASE_CHECKLIST.md`.
- **Reason:** coefficients and grading rules vary by programme/year and current academic-year rules are unclear; raw notation (`ABS`, blank, dash, `0`) must never be converted.

## ADR-005: Data source

- **Status:** Accepted.
- **Decision:** one supplied Google Drive folder only.

## ADR-006: Source fidelity and data minimization

- **Status:** Accepted.
- **Decision:** preserve raw grade notation and source provenance; no CIN storage; no matricule-based identity.

## ADR-007: Notifications

- **Status:** Accepted direction; **not implemented** (`DECISIONS.md` D11).
- **Decision:** account-scoped in-app notifications and opt-in generic browser push, behind deployment/privacy gate. No service worker, manifest, PWA, Web Push or in-app feed exists in `src/`; do not advertise as working.

## ADR-008: Design system

- **Status:** Accepted.
- **Decision:** `DESIGN.md` is UI source of truth; bilingual English/French; light/dark; editorial, high-contrast design. Exact source-derived document/numeric-mark counts are permitted on Home when ready, never invented counts (`DECISIONS.md` D7).

## ADR-009: Admin identity

- **Status:** Shipped gate; admin sign-in UI not implemented (`DECISIONS.md` D8, D11).
- **Decision:** admin access requires a permanent Supabase Auth user pinned in `ADMIN_USER_ID` (or server-managed `app_metadata` role); anonymous sessions are denied and `/admin/import` and `/api/import/*` return 403 until that user authenticates.
