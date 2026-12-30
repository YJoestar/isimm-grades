import { describe, expect, it } from 'vitest';
import { getFeatureFlags } from '@/lib/config/flags';

describe('server-enforced feature flags', () => {
  it('keeps personal-data features off by default', () => {
    expect(getFeatureFlags({})).toEqual({
      publicArchive: true,
      nameClaim: false,
      pdfRowExtraction: false,
      browserPush: false,
      adminSync: false,
    });
  });

  it('requires exact true string to enable a flag', () => {
    const flags = getFeatureFlags({
      NAME_CLAIM_ENABLED: 'TRUE',
      PDF_ROW_EXTRACTION_ENABLED: '1',
      BROWSER_PUSH_ENABLED: 'true',
      PUBLIC_ARCHIVE_ENABLED: 'false',
    });
    expect(flags).toEqual({
      publicArchive: false,
      nameClaim: true,
      pdfRowExtraction: false,
      browserPush: true,
      adminSync: false,
    });
  });
});
