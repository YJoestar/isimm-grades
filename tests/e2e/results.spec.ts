import { test, expect } from '@playwright/test';

test.describe('Results (desktop)', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/results');
    await expect(page.getByRole('heading', { name: 'My Results' })).toBeVisible();
  });

  test('renders records and preserves source notation', async ({ page }) => {
    await expect(page.getByText('45 records', { exact: true }).first()).toBeVisible();
    await expect(page.locator('tbody tr').first()).toBeVisible();
    await expect(page.locator('tbody').getByText('13', { exact: true }).first()).toBeVisible();
    await expect(page.locator('[data-kind="absence"]').first()).toContainText('ABS');
  });

  test('search commits to the URL and filters rows', async ({ page }) => {
    await page.getByLabel('Search results').fill('Réseaux');
    await page.keyboard.press('Enter');

    await expect.poll(() => new URL(page.url()).searchParams.get('q')).toBe('Réseaux');
    await expect(page.locator('tbody tr').first()).toBeVisible();
  });

  test('inline filters and more filters apply', async ({ page }) => {
    await page.getByLabel('Academic year').first().selectOption('2025-2026');
    await expect(page).toHaveURL(/year=2025-2026/);

    await page.getByRole('button', { name: 'More filters' }).click();
    const popover = page.locator('#results-filters-popover');
    await expect(popover).toBeVisible();
    await popover.getByLabel('Verification').selectOption('needs_review');
    await expect(page).toHaveURL(/verification=needs_review/);
    await page.keyboard.press('Escape');
  });

  test('sorting by result orders numeric values', async ({ page }) => {
    const header = page.locator('th', { hasText: 'Result' });
    await header.getByRole('button').click();
    await expect(header).toHaveAttribute('aria-sort', 'ascending');
  });

  test('pagination advances', async ({ page }) => {
    await page.getByRole('button', { name: 'Next', exact: true }).click();
    await expect(page).toHaveURL(/page=2/);
    await expect(page.getByText(/13.*24 of 45/).first()).toBeVisible();

    await page.getByRole('button', { name: 'Previous' }).click();
    await expect(page).toHaveURL(/\/results/);
  });

  test('view toggle switches grouping', async ({ page }) => {
    await page.getByRole('button', { name: 'List' }).click();
    await expect(page.getByRole('button', { name: 'List' })).toHaveAttribute('aria-pressed', 'true');

    await page.getByRole('button', { name: 'By period' }).click();
    await expect(page.getByRole('button', { name: 'By period' })).toHaveAttribute('aria-pressed', 'true');
  });

  test('filters survive a reload', async ({ page }) => {
    await page.getByLabel('Search results').fill('Réseaux');
    await page.keyboard.press('Enter');
    await page.waitForURL(/q=/);
    await page.reload();
    await expect(page).toHaveURL(/q=R%C3%A9seaux/);
  });
});

test('header theme toggle changes the document theme', async ({ page }) => {
  await page.goto('/results');
  await page.getByRole('button', { name: 'Switch to dark theme' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.getByRole('button', { name: 'Switch to light theme' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
});