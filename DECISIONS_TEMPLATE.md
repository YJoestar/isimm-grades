# ISIMM Grades — Architecture Decision Log

Copy into the application repository as `DECISIONS.md` and update as implementation choices are confirmed.

## ADR-001: Supabase + Vercel

- **Status:** Owner-selected.
- **Decision:** Next.js + TypeScript on Vercel; Supabase PostgreSQL/Auth.
- **Region target:** Supabase Paris (`eu-west-3`) + Vercel Paris (`cdg1`), pending legal/transfer approval and latency validation.
- **Reason:** Owner-selected, integrated Auth/Postgres and free-tier-first deployment.
- **Risks:** international data processing, free-tier pause/quotas, Vercel Hobby non-commercial restriction.

## ADR-002: Student account and name self-claim

- **Status:** Owner-selected; privacy risk explicitly accepted for product design, legal gate remains.
- **Decision:** Supabase Auth email/password; onboarding search over names extracted from PDFs; user selects candidate; claim status remains `self_claimed_unverified`.
- **Student verification:** none.
- **Risk:** any account can claim any name; RLS does not prove identity. Multiple accounts can claim the same candidate.

## ADR-003: Standard PDF format

- **Status:** Owner-confirmed.
- **Decision:** one primary parser profile `ISIMM_STANDARD_GRADE_SHEET_V1`; retain structural validation and quarantine deviations.

## ADR-004: Grade calculations

- **Status:** Accepted.
- **Decision:** no calculations in initial product or roadmap.
- **Reason:** coefficients and grading rules vary by programme/year and current academic-year rules are unclear.

## ADR-005: Data source

- **Status:** Accepted.
- **Decision:** one supplied Google Drive folder only.

## ADR-006: Source fidelity and data minimization

- **Status:** Accepted.
- **Decision:** preserve raw grade notation and source provenance; no CIN storage; no matricule-based identity.

## ADR-007: Notifications

- **Status:** Accepted direction.
- **Decision:** account-scoped in-app notifications and opt-in generic browser push, behind deployment/privacy gate.

## ADR-008: Design system

- **Status:** Accepted.
- **Decision:** `DESIGN.md` is UI source of truth; bilingual English/French; light/dark; editorial, high-contrast design.
