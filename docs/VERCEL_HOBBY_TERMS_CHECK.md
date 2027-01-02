# Vercel Hobby Plan: Terms and Student-Data Go-Live Check

**Checked:** 30 December 2026  
**Updated status:** 2 January 2027 (see `../DECISIONS.md` D5, D9 and `RELEASE_CHECKLIST.md`)
**Decision:** Vercel remains the owner-selected deployment target, but use of Hobby with real student names/grades is an **unresolved release blocker** until the terms are reviewed and Vercel clarifies the points below in writing. The linked Supabase project `etqhlnkvhyafyrlmroez` (`eu-west-1`) already contains real candidate names with a serving name-search/claim flow; `NAME_CLAIM_ENABLED` / `PDF_ROW_EXTRACTION_ENABLED` are inert for that flow and must not be treated as production safety gates.

## 1. Current terms that matter

Vercel's Terms of Service were last updated 19 October 2026 at the time checked. The current text includes:

1. **Hobby use restriction (Section 4):** Hobby may be used only for personal or non-commercial use.
2. **Your Content (Section 3):** the definition includes software, code, data, information, text, input and other materials uploaded, posted, delivered, provided, transmitted or stored in connection with Vercel services.
3. **Model training (Section 3):** the text says that on Hobby (and trial Pro), Vercel may use Your Content to train AI/ML models and share it with third parties for product development/model improvement. The terms describe an opt-out through Team settings or an Enterprise upgrade.
4. **Third-party benefit restriction (Section 12):** the text prohibits using Services for timesharing/service bureau purposes or otherwise for the benefit of a third party.
5. **Customer responsibility (Section 10 and Section 15):** the customer is responsible for configuring the service so personal data is not exposed without required consent and for having rights/permissions for the content and its processing.

Official source: https://vercel.com/legal/terms

Relevant current sections: 3, 4, 10, 12 and 15. Read the live terms in full before deployment; this file is not a legal interpretation or substitute for provider advice.

## 2. Why this is important for ISIMM Grades

The application is intended to serve multiple students, not only the project owner's private personal use. It may process names and marks from grade sheets. Those are materially different from a personal portfolio site.

The terms create questions that must not be guessed:

- Does a student-built, non-commercial service offered to classmates fit the Hobby plan's permitted use?
- Does the third-party-benefit restriction apply to this public student-facing service?
- How does Vercel apply the `Your Content` / Model Training clause to runtime request data, server-rendered personal records, logs, cached responses and content sent through Vercel Functions?
- Is there a supported way to opt out of Model Training on Hobby, and does it cover all relevant content and subprocessors?
- What contractual/data-processing terms apply to the exact Vercel deployment and region configuration?

Do not assume that because the primary database is in Supabase, no personal data is processed by Vercel. If a Next.js Server Component, Route Handler, Server Action, logging service or runtime function receives a name or mark, that data passes through Vercel's service path.

## 3. Required action before real-data deployment

The owner must review the current Vercel Terms and obtain written clarification from Vercel or qualified counsel about the questions above. Save the dated response in the project decision log.

Until the issue is resolved:

- Use synthetic/fabricated student records only on Vercel Hobby.
- Do not send actual grade rows, student names, CIN, matricule or raw grade PDFs through Vercel Functions or server rendering. Note: the linked project already serves real candidate names through `/api/names/search` and `/api/names/claim`; this makes the terms clarification an active release blocker, not a future-only concern.
- Do not rely on an informal assumption that a non-commercial educational project is automatically permitted.
- Do not treat an opt-out control as effective until its scope is confirmed in writing.

A static-only Vercel deployment with browser-to-Supabase requests may reduce what Vercel receives at runtime, but it does not by itself settle the Hobby use restriction, third-party-benefit clause, or all content/telemetry questions. Do not claim that this architecture solves the terms issue without written confirmation.

## 4. If Vercel Hobby is not suitable

Keep the application code portable. Possible next decisions are:

- use Vercel for a synthetic-data preview only and choose a different approved host for production;
- seek a written exception/appropriate Vercel plan and compare its cost with the zero-budget constraint;
- redesign the deployment so Vercel only serves static non-personal assets, then obtain provider/legal confirmation before enabling real data;
- pause the real-data launch until a compliant free or institution-approved hosting option is identified.

Do not silently change hosting provider or route personal data through an unreviewed service.

## 5. Related technical constraints

- Supabase PostgreSQL remains the primary application database.
- Vercel remains the currently selected front-end/deployment target, not an authorization to transfer/process real student data.
- Linked Supabase project region is currently `eu-west-1` (D9), not the earlier Paris recommendation; confirm the Vercel Function region after deployment. Use Paris (`cdg1`) Functions only if Vercel confirms plan availability and terms; any Paris Supabase (`eu-west-3`) migration only after the Tunisian international-transfer review.
- Keep dynamic personal responses `Cache-Control: private, no-store` and out of CDN/service-worker caches.
- Minimize runtime logs and redact all personal fields.
- No analytics/session replay that records name searches, marks or student-specific pages.

## 6. Source record

- Vercel Terms of Service (last updated 19 October 2026): https://vercel.com/legal/terms
- Vercel regions: https://vercel.com/docs/regions
- Vercel Function regions: https://vercel.com/docs/functions/configuring-functions/region
