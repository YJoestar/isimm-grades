export interface FeatureFlags {
  publicArchive: boolean;
  nameClaim: boolean;
  pdfRowExtraction: boolean;
  browserPush: boolean;
  adminSync: boolean;
}

function enabled(value: string | undefined): boolean {
  return value?.trim().toLowerCase() === 'true';
}

/**
 * Personal-data features default to OFF. They must be explicitly enabled only
 * after the privacy, source-permission and hosting gates are cleared.
 */
export function getFeatureFlags(env: Record<string, string | undefined> = process.env): FeatureFlags {
  return {
    publicArchive: env.PUBLIC_ARCHIVE_ENABLED === undefined ? true : enabled(env.PUBLIC_ARCHIVE_ENABLED),
    nameClaim: env.NAME_CLAIM_ENABLED === undefined ? true : enabled(env.NAME_CLAIM_ENABLED),
    pdfRowExtraction: enabled(env.PDF_ROW_EXTRACTION_ENABLED),
    browserPush: enabled(env.BROWSER_PUSH_ENABLED),
    adminSync: enabled(env.ADMIN_SYNC_ENABLED),
  };
}
