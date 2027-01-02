# Administration and Operations

> Canonical decisions: `../DECISIONS.md` (especially D8, D5, D11). This document mixes implemented behavior and target operations; unimplemented items are marked.

## 1. Administrator model

Exactly one administrator in v1. Do not build multi-tenant administration, invitations or a broad role-management system. Admin authentication is mandatory.

Use one immutable permanent Supabase Auth user UUID configured server-side (`ADMIN_USER_ID`) or a server-managed `app_metadata` role. Never trust a client-provided role, user metadata, arbitrary request header or hidden admin URL. Protect admin routes with server-side session validation and RLS/service-only access.

Current implementation (D8): `src/lib/auth/admin.ts` denies admin access to anonymous sessions (`is_anonymous` / anonymous provider). Because the app has no email/password sign-in path, the administrator currently signs in through a Supabase-provided auth flow/dashboard session or a future dedicated admin sign-in; `/admin/import` and `/api/import/*` return 403 until that permanent admin user is authenticated. No admin sign-in UI is implemented in-app.

## 2. Admin navigation (target)

Implemented now: `/admin/import` (local import runner) only.

Target navigation (NOT IMPLEMENTED unless noted; D11):

- Overview
- Drive source and sync
- Document catalogue
- Import/review queue (import history/retry exists via `/admin/import`; no review queue UI)
- Name candidate review
- Issue reports
- Notification events
- Audit log
- Settings

## 3. Overview dashboard (target; D11 not fully implemented)

Show real operational information only:

- last sync started/completed;
- sync success/partial/failed;
- files discovered/added/changed/removed/inaccessible;
- PDF download allowed/denied;
- extraction succeeded/held/failed;
- name candidates generated/ambiguous;
- pending parser and identity-candidate review count;
- last notification delivery outcome;
- Supabase/Vercel quota or service warnings.

No fake user counts, engagement stats or academic statistics.

## 4. Drive sync controls (target; D11 not implemented as UI)

No Drive metadata sync UI or dry-run preview UI is implemented. Current admin surface is `/admin/import` for the local reference pipeline only.

Target controls:

- Manual "Run sync" action.
- Dry-run preview of detected changes.
- Confirmation before publishing a changed document version.
- Retry transient errors.
- Show exact Drive file ID and original link in admin only.
- Do not allow admins to change the configured root folder casually; it is environment-controlled and fixed to the one supplied source.
- If the source permissions change, show state and stop downloading.

## 4b. Local import runner (simulation)

The admin import page (`/admin/import`) operates the reference Python pipeline through `/api/import/run`, `/api/import/history` and `/api/import/retry`. It is available only when `ADMIN_SYNC_ENABLED` is true and the actor is an admin.

Operations:

- **Dry run** — extract and classify, no database writes. Use first on any new source.
- **Names-only** — import candidate metadata without grade publication.
- **Full** — import names, metadata and parsed grade records (local development only).
- **History** — list past batches with per-file results and counts.
- **Retry** — re-run previously failed/review-required files from a batch (idempotent by content hash).

Safe summary: each batch returns counts and a safe summary only — no raw marks, CIN, matricule or full row payloads. The current archive (course manuals) yields all files `review_required` and 0 grade records; that is expected and is not a failure. See DATASET_IMPORT_AUDIT.md, LOCAL_INGESTION_SIMULATION.md and IMPORT_VALIDATION.md.

## 5. PDF and name-candidate review queue (target; D11 no review queue UI)

Each item shows:

- source document/version;
- page and row position;
- parser profile/version;
- extracted name fields and grade raw text (admin only);
- CIN must not appear in the parser output or review queue;
- limited academic context;
- parser warnings;
- duplicate-name candidates and reasons for ambiguity;
- approve, reject, correct application metadata, unlink/relink candidate or reprocess action;
- reason field for manual action.

Admin can correct the application's extracted metadata/mapping, but cannot present an edited mark as an official institutional correction. Preserve original extracted text and review history.

A manual admin mapping of name variants must be explicitly audited; it does not transform a self-claimed student account into a verified identity.

## 6. Issue reports (target; D11 not implemented)

Categories:

- broken source link;
- wrong document metadata;
- duplicate document;
- missing page/unreadable file;
- incorrect extraction;
- wrong or ambiguous name association;
- account/name-claim abuse;
- other.

Collect only document reference, optional page and explanation. Do not request CIN or matricule.

## 7. Audit log

Record admin actor ID, action, entity type/ID, timestamp, reason, request ID and safe before/after metadata diff. Do not log raw grade rows, CIN, passwords, auth tokens or full candidate search query payloads.

## 8. Recovery and emergency controls

- rotate Drive API key and Supabase secret key;
- revoke admin access;
- disable name claims and PDF row extraction;
- disable browser push;
- roll back a bad document version/candidate mapping;
- restore database from encrypted backup;
- remove a source document or candidate from the index;
- revoke affected sessions.

Server-side flags (see D5 in `../DECISIONS.md`):

```env
NAME_CLAIM_ENABLED=false
PDF_ROW_EXTRACTION_ENABLED=false
BROWSER_PUSH_ENABLED=false
ADMIN_SYNC_ENABLED=false
```

Important (D5): `/api/names/search` and `/api/names/claim` are intentionally decoupled from `NAME_CLAIM_ENABLED`, so these flags are **not** an effective runtime safety gate for live name search/claims. `PUBLIC_ARCHIVE_ENABLED` gates archive routes, `ADMIN_SYNC_ENABLED` gates admin import (bypassed only in `NEXT_PUBLIC_VERCEL_ENV=development`), and push is not implemented. Real-data release remains blocked by unresolved legal/privacy/Vercel Hobby terms gates.

## 9. Operational limits

Supabase Free can pause after inactivity and does not include automatic backups; Vercel Hobby has quotas and non-commercial-use terms. Show stale/degraded states, do not hide quota exhaustion behind a false success state, and maintain tested backups.
