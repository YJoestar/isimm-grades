import { describe, expect, it } from 'vitest';
import { mapAuthError } from '@/lib/auth/auth-errors';
import { isSameOriginRequest } from '@/lib/auth/csrf';
import { toNameCandidateDto, toSelectedCandidateContext } from '@/lib/auth/name-login';
import { toSafePipelineSummary } from '@/lib/ingestion/api-summary';

describe('auth error mapping', () => {
  it('maps anonymous-provider-disabled signals to anonymousDisabled (never invalidCredentials)', () => {
    expect(mapAuthError({ code: 'anonymous_provider_disabled', status: 422, message: 'Anonymous sign-ins are disabled' })).toEqual({ message: 'anonymousDisabled', tone: 'error' });
    expect(mapAuthError({ status: 422, message: 'Anonymous provider is off' })).toEqual({ message: 'anonymousDisabled', tone: 'error' });
  });

  it('maps captcha/rate-limit/network failures safely', () => {
    expect(mapAuthError({ code: 'captcha_failed' })).toEqual({ message: 'captchaFailed', tone: 'error' });
    expect(mapAuthError({ status: 429 })).toEqual({ message: 'rateLimited', tone: 'error' });
    expect(mapAuthError({ code: 'over_request_rate_limit' })).toEqual({ message: 'rateLimited', tone: 'error' });
    expect(mapAuthError({ status: 500 })).toEqual({ message: 'serviceUnavailable', tone: 'error' });
    expect(mapAuthError({ name: 'AuthRetryableFetchError' })).toEqual({ message: 'serviceUnavailable', tone: 'error' });
    expect(mapAuthError(null)).toEqual({ message: 'serviceUnavailable', tone: 'error' });
  });

  it('falls back to anonymousAuthFailed for other auth rejections', () => {
    expect(mapAuthError({ code: 'signup_disabled', status: 400, message: 'Signups not allowed' })).toEqual({ message: 'anonymousAuthFailed', tone: 'error' });
    expect(mapAuthError({ code: 'invalid_credentials', status: 400 })).not.toEqual({ message: 'invalidCredentials', tone: 'error' } as unknown);
  });
});

describe('name DTO allowlists', () => {
  it('keeps only safe candidate fields', () => {
    const dto = toNameCandidateDto({
      id: '11111111-1111-4111-8111-111111111111',
      display_name: 'Synth Dupont',
      programme_family_id: 'licence',
      cohort_context: '2025-2026',
      group_context: 'A',
      level_label: 'Licence 1',
      programme_label_en: 'Licence',
      programme_label_fr: 'Licence',
      // extra fields intentionally ignored by type/allowlist behavior
      ...( { normalized_full_name: 'synth dupont', source_row_count: 12, grade_decimal: 15 } as Record<string, unknown> ),
    } as never);
    expect(dto).toEqual({
      id: '11111111-1111-4111-8111-111111111111',
      displayName: 'Synth Dupont',
      programmeFamilyId: 'licence',
      programmeLabelEn: 'Licence',
      programmeLabelFr: 'Licence',
      levelLabel: 'Licence 1',
      cohortContext: '2025-2026',
      groupContext: 'A',
    });
    expect('normalized_full_name' in (dto as unknown as Record<string, unknown>)).toBe(false);
    expect('sourceRowCount' in (dto as unknown as Record<string, unknown>)).toBe(false);
  });

  it('maps selected candidate only for self_claimed_unverified rows', () => {
    const selected = toSelectedCandidateContext({
      candidate_id: '11111111-1111-4111-8111-111111111111',
      display_name: 'Synth Dupont',
      programme_family_id: 'licence',
      level_label: 'Licence 1',
      cohort_context: '2025-2026',
      group_context: 'A',
      claim_status: 'self_claimed_unverified',
      selected_at: '2026-12-31T00:00:00Z',
    });
    expect(selected?.claimStatus).toBe('self_claimed_unverified');
    expect(toSelectedCandidateContext({
      candidate_id: '11111111-1111-4111-8111-111111111111',
      display_name: 'Synth Dupont',
      programme_family_id: null,
      level_label: null,
      cohort_context: null,
      group_context: null,
      claim_status: 'verified',
      selected_at: '2026-12-31T00:00:00Z',
    })).toBeNull();
  });
});

describe('CSRF same-origin guard', () => {
  it('rejects cross-site and mismatched origins', () => {
    expect(isSameOriginRequest(new Request('https://example.test/api/names/claim', {
      method: 'POST', headers: { 'sec-fetch-site': 'cross-site', origin: 'https://example.test', host: 'example.test' },
    }))).toBe(false);
    expect(isSameOriginRequest(new Request('https://example.test/api/names/claim', {
      method: 'POST', headers: { origin: 'https://evil.example', host: 'example.test' },
    }))).toBe(false);
  });

  it('allows same-origin and safe server-to-server requests', () => {
    expect(isSameOriginRequest(new Request('https://example.test/api/names/claim', {
      method: 'POST', headers: { origin: 'https://example.test', host: 'example.test' },
    }))).toBe(true);
    expect(isSameOriginRequest(new Request('https://example.test/api/names/claim', {
      method: 'POST', headers: { origin: 'https://example.test', 'x-forwarded-host': 'example.test, internal.proxy' },
    }))).toBe(true);
    expect(isSameOriginRequest(new Request('https://example.test/api/names/claim', { method: 'POST' }))).toBe(true);
    expect(isSameOriginRequest(new Request('https://example.test/api/names/claim', {
      method: 'POST', headers: { origin: '::::' },
    }))).toBe(false);
  });
});

describe('safe pipeline summary', () => {
  it('drops sensitive file/path/error fields and sanitizes values', () => {
    const summary = toSafePipelineSummary({
      batch_id: '11111111-1111-4111-8111-111111111111',
      status: 'completed',
      files_discovered: 5,
      files_processed: 4,
      files_failed: 1,
      files_skipped: 0,
      names_extracted: 10,
      names_imported: 9,
      duplicates_detected: 1,
      grade_records_imported: 3,
      error_code: 'bad/code',
      file_records: [{ source_path: 'C:\\secret\\file.pdf', error_message: 'stack trace' }],
      source_path: 'C:\\secret',
    }, 'dry_run');

    expect(summary).toEqual({
      batch_id: '11111111-1111-4111-8111-111111111111',
      import_mode: 'dry_run',
      status: 'completed',
      files_discovered: 5,
      files_processed: 4,
      files_failed: 1,
      files_skipped: 0,
      names_extracted: 10,
      names_imported: 9,
      duplicates_detected: 1,
      grade_records_imported: 3,
      error_code: null,
      safe_summary: null,
    });
    expect(JSON.stringify(summary)).not.toContain('source_path');
    expect(JSON.stringify(summary)).not.toContain('file_records');
  });
});
