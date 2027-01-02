import { expect, test, type BrowserContext } from '@playwright/test';

const MOCK = 'http://127.0.0.1:54399';

async function postTest(body: Record<string, unknown>) {
  const res = await fetch(`${MOCK}/__test`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
  expect(res.ok).toBeTruthy();
}

async function getStats() {
  const res = await fetch(`${MOCK}/__test/stats`);
  expect(res.ok).toBeTruthy();
  return (await res.json()) as {
    userCount: number;
    users: Array<{ id: string; user_metadata_keys: string[]; is_anonymous: boolean }>;
    activeClaims: Array<{ user_id: string; candidate_id: string }>;
  };
}

async function newContext(browser: import('@playwright/test').Browser, n: number): Promise<BrowserContext> {
  return browser.newContext({
    baseURL: 'http://127.0.0.1:3000',
    extraHTTPHeaders: { 'x-forwarded-for': `127.0.77.${n}` },
  });
}

test.beforeEach(async () => {
  await postTest({ action: 'reset' });
});

test('name-only sign-in flow (happy path + session + logout)', async ({ browser }) => {
  test.setTimeout(120_000);
  const context = await newContext(browser, 1);
  const page = await context.newPage();

  await page.goto('/sign-in');
  await expect(page.locator('input[type="email"]')).toHaveCount(0);
  await expect(page.locator('input[type="password"]')).toHaveCount(0);
  await expect(page.locator('input[type="tel"]')).toHaveCount(0);
  const nameInput = page.locator('input[name="name"]');
  await expect(nameInput).toHaveCount(1);
  await expect(page.locator('body')).toContainText('Your temporary session is tied to this browser');
  await expect(page.locator('a[href="/sign-up"]')).toHaveCount(0);

  // Switch to French and confirm notice exists (localized).
  await page.getByRole('button', { name: 'FR', exact: true }).first().click();
  await expect(page.locator('body')).toContainText('Votre session temporaire est liée à ce navigateur');
  await page.getByRole('button', { name: 'EN', exact: true }).first().click();

  // Short query should not trigger search.
  let searchRequests = 0;
  page.on('request', (req) => { if (req.url().includes('/api/names/search')) searchRequests += 1; });
  await nameInput.fill('Sy');
  await page.waitForTimeout(500);
  expect(searchRequests).toBe(0);

  // Real query returns homonym options.
  await nameInput.fill('Synth Dupont');
  const list = page.locator('ul[aria-label="Matching names"]');
  await expect(list).toBeVisible();
  const options = list.getByRole('button');
  await expect(options).toHaveCount(2);
  await expect(page.getByText('Group: A')).toBeVisible();
  await expect(page.getByText('Group: B')).toBeVisible();
  await expect(page.locator('body')).not.toContainText('source_row_count');
  await expect(page.locator('body')).not.toContainText('normalized_full_name');

  // Select explicit candidate.
  await options.filter({ hasText: 'Group: A' }).first().click();
  const submit = page.getByRole('button', { name: 'Continue with name', exact: true });
  await expect(submit).toBeEnabled();
  await submit.click();

  await page.waitForURL('**/account');
  await expect(page.getByRole('heading', { name: 'Synth Dupont' })).toBeVisible();
  await expect(page.getByText('Self-claimed (unverified)').first()).toBeVisible();
  await expect(page.locator('body')).not.toContainText(/\bVerified\b/);

  // Cookie/session persisted.
  const cookies = await context.cookies();
  const sbCookies = cookies.filter((c) => /^sb-.+-auth-token/.test(c.name));
  expect(sbCookies.length).toBeGreaterThan(0);

  const stats = await getStats();
  expect(stats.userCount).toBe(1);
  expect(stats.users[0].is_anonymous).toBe(true);
  expect(stats.users[0].user_metadata_keys).toEqual([]);

  // Refresh keeps session.
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Synth Dupont' })).toBeVisible();

  // New tab/context page not needed; same context new page keeps cookies.
  const page2 = await context.newPage();
  await page2.goto('/account');
  await expect(page2.getByRole('heading', { name: 'Synth Dupont' })).toBeVisible();

  // Sign out clears session.
  await page.getByRole('button', { name: 'Sign out', exact: true }).click();
  await page.waitForURL('**/sign-in');
  const afterCookies = await context.cookies();
  const remaining = afterCookies.filter((c) => /^sb-.+-auth-token/.test(c.name) && c.value);
  expect(remaining).toEqual([]);
  await page.goto('/account');
  await expect(page.getByText('Sign in with your name')).toBeVisible();
  await expect(page.locator('body')).not.toContainText('Synth Dupont');

  await context.close();
});

test('name-only sign-in negative and admin denial cases', async ({ browser }) => {
  test.setTimeout(120_000);
  const context = await newContext(browser, 2);
  const page = await context.newPage();

  await page.goto('/sign-in');
  const nameInput = page.locator('input[name="name"]');
  const submit = page.getByRole('button', { name: 'Continue with name', exact: true });
  await expect(submit).toBeDisabled();

  // No selection -> submit disabled / hint.
  await nameInput.fill('Synth Dupont');
  await expect(page.locator('ul[aria-label="Matching names"]')).toBeVisible();
  await expect(submit).toBeDisabled();
  await expect(page.locator('body')).toContainText('Choose one matching entry from the suggestions to continue.');

  // Nonexistent name.
  await nameInput.fill('Zzzqxwv Nonexistent');
  await expect(page.getByText('No available entry matches that name. Check the spelling as published and try again.')).toBeVisible();

  // Anonymous disabled.
  await postTest({ action: 'setAnonymousEnabled', enabled: false });
  try {
    await nameInput.fill('Synth Dupont');
    await page.locator('ul[aria-label="Matching names"]').getByRole('button').first().click();
    await expect(submit).toBeEnabled();
    await submit.click();
    await expect(page.getByText(/Anonymous Sign-Ins is disabled/i)).toBeVisible();
    await expect(page.locator('body')).not.toContainText('Name not found');
    const stats = await getStats();
    expect(stats.userCount).toBe(0);
  } finally {
    await postTest({ action: 'setAnonymousEnabled', enabled: true });
  }

  // Successful sign-in for admin denial / IDOR checks.
  await nameInput.fill('Synth Dupont');
  await page.locator('ul[aria-label="Matching names"]').getByRole('button').filter({ hasText: 'Group: A' }).first().click();
  await submit.click();
  await page.waitForURL('**/account');

  // Anonymous cannot access admin routes/APIs.
  const adminPage = await context.request.get('/admin/import');
  expect(adminPage.status()).toBe(404);
  const adminStatus = await context.request.get('/api/admin/status');
  expect(adminStatus.status()).toBe(403);
  const history = await context.request.get('/api/import/history');
  expect(history.status()).toBe(403);
  const run = await context.request.post('/api/import/run', { data: { mode: 'dry_run' } });
  expect(run.status()).toBe(403);

  // Unauthenticated claim GET
  const ctx2 = await newContext(browser, 3);
  const claimUnauth = await ctx2.request.get('/api/names/claim');
  expect(claimUnauth.status()).toBe(401);
  await ctx2.close();

  // Cross-site POST is blocked
  const csrf = await context.request.post('/api/names/claim', {
    headers: { origin: 'https://evil.example' },
    data: { candidateId: '88888888-8888-4888-8888-888888888888' },
  });
  expect(csrf.status()).toBe(403);

  await context.close();
});

test('results page still renders local synthetic records (no live DB)', async ({ browser }) => {
  const context = await newContext(browser, 4);
  const page = await context.newPage();
  await page.goto('/results');
  await expect(page.getByRole('heading', { name: 'My Results' })).toBeVisible();
  await expect(page.getByText('45 records').first()).toBeVisible();
  await expect(page.getByText('ABS (Absence)').first()).toBeVisible();
  await context.close();
});
