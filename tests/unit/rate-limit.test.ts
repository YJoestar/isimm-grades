import { describe, expect, it } from 'vitest';
import { checkRateLimit } from '@/lib/auth/rate-limit';

describe('rate limiting', () => {
  it('allows requests up to the limit and blocks afterwards', () => {
    const start = 1_000_000;
    for (let i = 0; i < 3; i += 1) {
      expect(checkRateLimit('search:ip', 3, 60_000, start).allowed).toBe(true);
    }
    const blocked = checkRateLimit('search:ip', 3, 60_000, start + 1_000);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSeconds).toBeGreaterThan(0);
  });

  it('resets after the fixed window', () => {
    expect(checkRateLimit('claim:ip', 1, 60_000, 10_000).allowed).toBe(true);
    expect(checkRateLimit('claim:ip', 1, 60_000, 11_000).allowed).toBe(false);
    expect(checkRateLimit('claim:ip', 1, 60_000, 70_001).allowed).toBe(true);
  });

  it('isolates independent keys', () => {
    expect(checkRateLimit('a', 1, 60_000, 0).allowed).toBe(true);
    expect(checkRateLimit('b', 1, 60_000, 0).allowed).toBe(true);
  });
});
