# Results Radar, Notifications and PWA

**Status (2 January 2027): NOT IMPLEMENTED.** No service worker, web manifest, installable PWA, Web Push/VAPID, in-app notification feed, follow preferences, or Results Radar exists in `src/`. This document is a specification target only; do not mark `QA_ACCEPTANCE.md` notification checkboxes as passed. See `../DECISIONS.md` D11 and D5, and `RELEASE_CHECKLIST.md`.

## 1. Account-aware notification model

Visitors get a name-only anonymous Supabase Auth session only after explicitly selecting a candidate (D1). Any future in-app preferences and notifications would be persisted per Auth user, subject to the privacy/hosting gate.

- In-app feed shows document events produced by successful sync/import runs.
- Users follow programmes, levels, subjects and assessment categories.
- Preferences are stored per authenticated account.
- Browser push subscriptions are per user and browser/device.
- Push is opt-in and can be revoked from settings/browser permissions.
- Show the actual last successful sync time; do not promise instant result detection.

## 2. Event types

```ts
type DocumentEventType =
  | 'document_added'
  | 'document_updated'
  | 'document_removed'
  | 'document_access_lost'
  | 'document_reindexed';
```

Events carry document metadata only. Never place a student's name, grade, matricule, CIN, account name claim or individual record in the event payload.

## 3. In-app notification behavior

- Notifications are associated with `auth.uid()` (future implementation; none shipped).
- RLS restricts a user to their own notification rows and preferences.
- Feed entries link to the relevant public/authorized document detail page.
- If a source document is removed or inaccessible, say so honestly.
- Do not generate a notification for a parser failure or unapproved extraction.
- Avoid duplicate notifications for the same document version/event.

## 4. Browser push

- Use standard Push API, service worker and VAPID.
- Ask for permission only after the user explicitly clicks Enable notifications.
- Store subscription endpoint, p256dh/auth keys, user ID, created/expiry timestamps and status in Supabase; treat them as sensitive technical identifiers.
- RLS lets the user view/delete only their own subscriptions; server sends pushes using a secret VAPID private key.
- Generic text only, e.g. “A new grade document is available for a programme you follow.”
- Never include marks, student names, matricules, candidate names, or personal dashboard data.
- Clean up expired endpoints after permanent delivery failures (such as 404/410) and according to a defined retention window.
- Push is not implemented (D11); `BROWSER_PUSH_ENABLED` is inert until implemented. Keep it disabled and keep real-data deployment blocked by the unresolved hosting/data-processing gates (D5).

## 5. PWA caching

- Cache static app shell assets only.
- Cache public document metadata only when safe and versioned.
- Never cache profile pages, name search, selected student records, account data or admin responses in the service worker or CDN.
- Private route headers: `Cache-Control: private, no-store`.
- Offline UI must explain that live records/notifications cannot refresh offline.
- Provide a clear sign-out action that removes local account-scoped view state.

## 6. Account settings

- In-app notification toggle.
- Browser push enable/disable.
- Follow/unfollow categories.
- Per-language localized notification copy.
- Revoke a browser/device subscription.
- Account deletion should remove profile claims/preferences and follow approved data-retention handling.

## 7. iOS note

Apple web-push support has platform/version and Home Screen web app requirements. Verify Apple's current requirements before displaying platform-specific instructions; do not show a broken push control on unsupported browsers.
