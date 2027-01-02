# Google Drive Discovery and Synchronization

**Status (2 January 2027):** Target/specification. Drive discovery/sync and document events are not implemented in the shipped app; the local reference pipeline is exercised through `/admin/import` (see `../DECISIONS.md` D11 and `RELEASE_CHECKLIST.md`). Real-data deployment remains gated by legal/privacy/Vercel Hobby review (D5).

## 1. Configured source

The only configured source is the public Drive folder:

`https://drive.google.com/drive/folders/11cky-THcM5WZzZ633otzWXkag0-LZRqj`

Folder ID:

`11cky-THcM5WZzZ633otzWXkag0-LZRqj`

Do not add other source roots or accept student-submitted files in v1.

## 2. Google API discovery

Use the Google Drive API `files.list` endpoint. The API supports a query for children of a folder, for example:

```text
'FOLDER_ID' in parents and trashed = false
```

Implementation requirements:

- `pageSize` up to the documented supported value; always follow `nextPageToken` until exhausted.
- Request only fields needed for indexing: `id`, `name`, `mimeType`, `parents`, `modifiedTime`, `size`, `md5Checksum` (when available), `webViewLink`, `resourceKey`, `capabilities.canDownload`, `shortcutDetails` if relevant.
- Recursively enumerate nested folders. Store the folder path separately from PDF-declared semester/programme.
- Handle shared-drive parameters (`supportsAllDrives`, `includeItemsFromAllDrives`) when the folder is in a shared drive.
- Handle Drive shortcuts deliberately; resolve the target only where access is permitted and preserve shortcut source metadata.
- Use a read-only API key for public metadata where sufficient. Do not embed the API key in frontend code. Use OAuth only if access to the actual folder requires an authorized account and the account owner has approved it.
- Honor resource keys for link-shared resources. Preserve `resourceKey` where returned and use `X-Goog-Drive-Resource-Keys` for relevant requests as documented by Google.
- Do not bypass permissions or download restrictions.

## 3. Discovery algorithm

1. Start from configured root ID.
2. List all children, following pagination.
3. For folder children, recurse, with cycle/duplicate protection.
4. For files, create/update manifest metadata.
5. Classify MIME type. PDF is supported for row extraction; other types are visible as unsupported in admin/archive if useful.
6. Compare `modifiedTime`, available checksum and downloaded content SHA-256.
7. Mark files that are no longer returned as removed only after a successful complete traversal; incomplete API failures must not create false deletion events.
8. For each candidate changed PDF, check `capabilities.canDownload` and attempt only an allowed download.
9. Parse into a staged version, never directly overwrite the currently published version.
10. Validate and review.
11. Publish only validated metadata/records.
12. Emit a document event after successful publication (document event feed not implemented; D11).

## 4. Version/change detection

A Drive file ID is the stable logical identity. Content hash is the version identity.

- Filename changed, same ID/hash: update display metadata; no duplicate record.
- Modified time changed, same downloaded hash: record metadata refresh but do not duplicate grade rows.
- Content hash changed: new document version; compare with prior extraction.
- File missing after complete sync: mark source missing/removed; retain an internal audit state.
- API error or incomplete pagination: mark sync partial; do not infer removals.
- Access denied/download disabled: mark inaccessible or metadata-only; do not repeatedly hammer the endpoint.

## 5. Sync cadence

Target: one scheduled run every 6 hours plus manual admin trigger (not implemented; D11). The actual schedule is a configurable free-tier choice, not a promise of immediate notification. Display last successful sync in the UI. GitHub Actions schedules can run late; the system must report actual completion time.

Use a full reconciliation run daily or when a partial run is detected. If quotas are approached, reduce frequency and show the state honestly.

## 6. Failure handling

Classify errors:

- auth/API key invalid;
- rate limited/quota exceeded;
- root folder missing/private;
- partial pagination/incomplete traversal;
- resource key required;
- file download disabled;
- source MIME unsupported;
- file deleted/removed;
- corrupt or truncated PDF;
- network/transient error.

Retry transient errors with bounded exponential backoff and jitter. Do not retry permanent permission errors continuously. Maintain a dead-letter/review list for files that repeatedly fail.

## 7. Secrets

Environment variables/secrets:

```env
DRIVE_ROOT_FOLDER_ID=11cky-THcM5WZzZ633otzWXkag0-LZRqj
GOOGLE_DRIVE_API_KEY=
DRIVE_RESOURCE_KEYS_JSON=
INGESTION_API_URL=
INGESTION_API_TOKEN=
```

Only the root folder ID is non-secret. Keep credentials in the workflow/provider secret manager. Never place an API key in a Vite `VITE_` variable. A key used in browser requests is public by definition.

## 8. Output manifest

For each file, emit an ingestion manifest record containing:

- Drive ID;
- name;
- mime type;
- source folder path;
- Drive modified time;
- size;
- available Drive checksum;
- web view link;
- download capability;
- resource-key-required state;
- discovered timestamp;
- sync run ID;
- change classification.

Never include grade rows, names, matricules or CIN in a public build artifact.

## 9. Respectful operation

Use bounded concurrency (start with 2–4 concurrent file downloads), backoff on 429/5xx, and cache unchanged metadata. Do not scrape Drive HTML when the API is available. Do not use browser automation to bypass Drive permissions.
