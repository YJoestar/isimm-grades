# Research Sources and Verification Notes

**Research checked:** 30 December 2026. Prefer official/primary documentation. Provider plans, limits, APIs, regions and Tunisian law can change; re-check immediately before deployment.

**Implementation alignment (2 January 2027):** See `../DECISIONS.md` (D1, D5, D6, D9, D11) and `RELEASE_CHECKLIST.md`. Some links below (e.g. password-based Auth, email confirmation) are historical research context, not the shipped student flow: live entry is name-only anonymous Supabase Auth after explicit candidate selection.

## Google Drive API

1. Google Drive API — Search for files and folders: https://developers.google.com/workspace/drive/api/guides/search-files  
   Relevant: `files.list`, parent-folder query, pagination and recursive traversal.
2. Google Drive API — Resource keys: https://developers.google.com/workspace/drive/api/guides/resource-keys  
   Relevant: `resourceKey` and `X-Goog-Drive-Resource-Keys` handling for link-shared items.
3. Google Drive API — Download and export files: https://developers.google.com/workspace/drive/api/guides/manage-downloads  
   Relevant: downloading content and respecting access/capability restrictions.

## Supabase: database, Auth and RLS

4. Supabase — Available regions: https://supabase.com/docs/guides/platform/regions  
   Relevant: project region selection, specific regions and the fact that region changes require migration to another project.
5. Supabase — Data residency and transfers FAQ: https://supabase.com/legal/privacy-resources/data-residency-and-transfers-faq  
   Relevant: primary database/Auth/storage location and processing categories that may occur outside the selected region.
6. Supabase — Regions overview: https://supabase.com/regions  
   Relevant: the current list includes Paris (`eu-west-3`) and Frankfurt (`eu-central-1`); region selection alone is not proof of legal compliance.
7. Supabase — Next.js server-side Auth/client setup: https://supabase.com/docs/guides/auth/server-side/creating-a-client?framework=nextjs  
   Relevant: `@supabase/ssr`, cookie-backed sessions and server/client separation.
8. Supabase — Which package to use: https://supabase.com/docs/guides/auth/choosing-a-server-package  
   Relevant: when to use `supabase-js`, `@supabase/ssr` or `@supabase/server`.
9. Supabase — Password-based Auth: https://supabase.com/docs/guides/auth/passwords  
   Relevant: email/password signup and signin.
10. Supabase — General Auth configuration: https://supabase.com/docs/guides/auth/general-configuration  
    Relevant: Confirm Email behavior; disabling it implicitly confirms an email without proving ownership.
11. Supabase — Auth testing flows: https://supabase.com/docs/guides/auth/testing-auth-flows  
    Relevant: hosted built-in email sender limitations; verify actual sender configuration before promising confirmation or reset email delivery.
12. Supabase — Row Level Security: https://supabase.com/docs/guides/database/postgres/row-level-security  
    Relevant: explicit select/insert/update/delete policies and `auth.uid()`.
13. Supabase — Managing user data: https://supabase.com/docs/guides/auth/managing-user-data  
    Relevant: user metadata is editable by users; don't use it for authorization. Use server-managed app metadata for trusted claims.
14. Supabase — Pricing: https://supabase.com/pricing  
    Relevant: current Free-tier quotas and limitations.
15. Supabase — Free project pausing: https://supabase.com/kb/faqs/platform/free-project-pausing  
    Relevant: inactivity pausing and restore implications.

## Vercel: hosting, regions and terms

16. Vercel — Regions: https://vercel.com/docs/regions  
    Relevant: available Function regions; Paris is `cdg1`; default region and global network behavior.
17. Vercel — Configuring Function regions: https://vercel.com/docs/functions/configuring-functions/region  
    Relevant: configure Functions close to the database; Hobby plan is limited to one region.
18. Vercel — Hobby plan: https://vercel.com/docs/plans/hobby  
    Relevant: current free usage quotas and resource caps.
19. Vercel — Terms of Service: https://vercel.com/legal/terms  
    Relevant: current Hobby personal/non-commercial restriction; `Your Content` Model Training clause; third-party-benefit restriction; customer responsibility for rights and personal-data handling. The application to ISIMM Grades must be clarified in writing before real data is processed through Vercel Hobby.

## Tunisian data protection

20. Official JORT text — Organic Law No. 2004-63 of 27 July 2004: https://www.cnudst.rnrt.tn/jortsrc/2004/2004f/Jo0602004.pdf  
    Use the official legal text for definitive interpretation. Relevant provisions include personal-data definitions, processing purpose, prior declaration/authorization, accuracy/security/confidentiality, consent/disclosure and international transfer.
21. INPDP: https://www.inpdp.tn/  
    Relevant: declarations, authorizations, rights and procedures. Consult directly for this project.
22. Tunisian Assembly — proposed Bill No. 095/2025: https://www.arp.tn/loi/project/4237  
    The status reviewed in the December 2026 research showed committee consideration; do not treat a proposal as enacted law. Re-check official status before launch.

## Frontend and accessibility

23. W3C — WCAG 2.2: https://www.w3.org/TR/WCAG22/  
    Relevant: accessibility success criteria and AA target.
24. MDN — Push API: https://developer.mozilla.org/docs/Web/API/Push_API  
    Relevant: service worker push architecture.
25. MDN — PushManager.subscribe: https://developer.mozilla.org/docs/Web/API/PushManager/subscribe  
    Relevant: user consent, subscription options and endpoint keys.
26. Apple — Web Push for web apps: https://developer.apple.com/notifications/  
    Relevant: iOS/iPadOS Home Screen web app requirements; verify current version requirements.

## Claude Code design tooling

27. Anthropic Claude Code — Plugins: https://docs.anthropic.com/en/docs/claude-code/plugins  
    Relevant: plugin/marketplace installation and management.
28. Anthropic official Claude plugins repository: https://github.com/anthropics/claude-plugins-official  
    Relevant: official `frontend-design` plugin; verify current plugin version and command names.
29. Impeccable: https://impeccable.style/  
    Relevant: optional design critique/audit/polish workflows. Not a substitute for project-specific rules.
30. UI/UX Pro Max: https://github.com/nextlevelbuilder/ui-ux-pro-max-skill  
    Relevant: optional additional design-system patterns; avoid stacking overlapping skills.

## Research interpretation

- Linked Supabase project `etqhlnkvhyafyrlmroez` is in `eu-west-1` (D9); earlier Paris (`eu-west-3`) / Vercel Paris (`cdg1`) were latency-oriented recommendations, not a legal-compliance decision.
- Supabase Free and Vercel Hobby can support synthetic-data prototyping, but both have limits. Supabase Free can pause after inactivity and has no automatic backups. Vercel Hobby is contractually limited to personal/non-commercial use; the current Terms also contain Model Training and third-party-benefit clauses. Do not pass real student names/marks through Vercel Hobby until written clarification is obtained.
- Turning off Supabase email confirmation is historical research context; the shipped student flow is name-only anonymous Supabase Auth with no email/password signup, email confirmation or password recovery (D1). A name is not identity verification.
- Supabase currently documents `@supabase/ssr` with cookie-backed browser/server clients for Next.js. Re-check the currently installed version and migration notes; the package has had breaking changes.
- Supabase RLS can isolate account rows, but it cannot prove that the person selecting a student name is that student.
- The owner confirms one consistent logical grade-sheet table format. Use one parser profile with structural checks and review of deviations.
- No source establishes current ISIMM grade coefficients/formulas for the user's academic year. The parser and ingest pipeline compute no coefficients, weighted averages, credits, rankings or official academic decisions; the linked dashboard does compute descriptive statistics from numeric raw marks of the selected candidate, with the >=10/<10 threshold conflict still an open owner decision (D6).
- The uploaded ZIP audit describes the export provided in this conversation, not the live Drive folder's current state.


## ISIMM identity, social and campus-photo research

Research checked on 30 December 2026. Social platforms may require login or block automated access; search snippets and mirrors are not official brand authorities.

31. [ISIMM official website](http://www.isimm.rnu.tn/) — identified as the official site in institutional profiles; it did not load in the research browser on the research date. No current CSS tokens, official brand manual or authoritative logo download could be inspected.
32. [ISIMM official LinkedIn page](https://tn.linkedin.com/school/isimm/) — institutional description, programme context and publicly indexed posts. Direct profile access is partly limited by platform login/robots behavior.
33. [ISIMM public posts indexed by SchoolAndCollegeListings](https://www.schoolandcollegelistings.com/TN/Monastir/44294427042/ISIMM---Institut-Sup%C3%A9rieur-d%27Informatique-et-de-Math%C3%A9matiques-de-Monastir) — secondary mirror of public Facebook-like posts; not an official source of brand rules.
34. [IEEE ISIMM Student Branch](https://isimm.ieee.tn/) and [events/gallery](https://isimm.ieee.tn/events) — student-organization imagery and activity. This is a student branch, not the institute's official identity guide.
35. [IEEE ISIMM Student Branch LinkedIn page](https://tn.linkedin.com/company/ieee-isimm-student-branch) — student community mission and public presence.
36. [Microsoft Tech Club - ISIM Monastir](https://tn.linkedin.com/company/microsoft-tech-club-isim-monastir) — public student-club presence and event imagery; its colourful club letters and University of Monastir emblem are not ISIMM brand assets.
37. [ISIMM courtyard photo on Plurielle](https://plurielle.tn/pro/wp-content/uploads/2022/06/photo-58708.jpeg) and [context page](https://plurielle.tn/pro/monastir/institut-superieur-dinformatique-et-de-mathematiques-de-monastir/) — visual reference showing pale facades, vivid blue architectural columns/rails, trees and courtyard paving. Third-party photo; no reuse rights implied.
38. [Radio Culture / Tunisian Radio — ISIMM institutional day, 4 December 2025](https://www.radioculturelle.tn/article/693145992b5755c3b59d4da2/%D8%A7%D9%84%D9%85%D9%86%D8%B3%D8%AA%D9%8A%D8%B1-%D8%A7%D9%86%D8%B9%D9%82%D8%A7%D8%AF-%D8%A7%D9%84%D8%AF%D9%88%D8%B1%D8%A9-%D8%A7%D9%84%D8%AB%D8%A7%D9%86%D9%8A%D8%A9-%D9%84%D9%8A%D9%88%D9%85-%D8%A7%D9%84%D9%85%D8%A4%D8%B3%D8%B3%D8%A9-%D9%85%D9%86-%D8%AA%D8%AA%D8%B8%D9%8A%D9%85-%D8%A7%D9%84%D9%85%D8%B9%D9%87%D8%AF-%D8%A7%D9%84%D8%B9%D8%A7%D9%84%D9%8A-%D9%84%D9%84%D8%A5%D8%B9%D9%84%D8%A7%D9%85%D9%8A%D8%A9-%D9%88%D8%A7%D9%84%D8%B1%D9%8A%D8%A7%D8%B6%D9%8A%D8%A7%D8%AA) — main gate photograph showing a dark bilingual sign, blue gate and pale campus building. Photo use remains subject to permission.
39. [ISIMM LinkedIn indexed post about new students](https://fr.linkedin.com/posts/isimm_scores-des-derniers-orient%C3%A9s-%C3%A0-lisimm-un-activity-7225536555338084352-xB4U) — confirms institutional social activity, but does not establish a current brand guide.
40. [ISIMM institutional profile in OpenAlex](https://openalex.org/institutions/I4387153576) — corroborates the institution name and University of Monastir affiliation; it is not a branding authority.

## Naming and collision research

Searches on 30 December 2026 compared candidate names with Tunisian technology businesses, education apps, student tools and broader brands. Examples found:

- [Noqta Tunisia](https://noqta.tn/en) — local software/AI collision.
- [Daraj](https://daraj.app/) — education-product collision.
- [Daftar](https://play.google.com/store/apps/details?id=com.mtech.daftar) — school-management/study-product collision.
- [Sijill](https://murooah.com/studio/applications/sijill) and [Sijil](https://sijil.pk/en) — study-record/school-management collision.
- [Mizan](https://play.google.com/store/apps/details?id=com.catengineering.mizan), [Mimora](https://play.google.com/store/apps/details?id=app.mimora.mobile), [Nomra](https://nomra.fr/) and [Notera](https://play.google.com/store/apps/details?id=com.notera) — visible adjacent app/product uses.
- [WIPO Global Brand Database](https://branddb.wipo.int/en/IPO-TN/quicksearch/results?by=brandName) — route for formal trademark screening with Tunisia/INNORPI coverage. A search-engine scan is not a legal clearance search.

The provisional M-ARK candidate did not surface an obvious directly competing grade/education product in exact web searches. No registrar inventory, social-handle reservation or professional trademark search was completed. See `BRAND_RESEARCH.md` and `NAME_SHORTLIST.md` for the limitations and required checks.

## Brand research interpretation

- Public campus photography consistently suggests a white/pale architectural base, strong blue structural elements, dark signage and courtyard greenery. These observations inspire the proposed M-ARK palette; they are not official ISIMM hex codes.
- A University of Monastir symbol visible in some event imagery is not automatically the ISIMM logo.
- An externally hosted PDF contains a possible institutional header emblem, but is not an authoritative asset source. Do not trace or reuse it.
- Facebook access was blocked/restricted; Instagram's official ISIMM identity was not reliably verified. LinkedIn and publicly indexed mirrors were used as supplementary context.
- The identity is deliberately independent: use original M-ARK geometry and a clear non-official project note.
