import { test, expect, devices } from '@playwright/test';

test.use({ ...devices['Pixel 7'] });

test.describe('Results (mobile)', () => {
  test('shows cards and applies filters from the dialog', async ({ page }) => {
    await page.goto('/results');
    await expect(page.getByRole('heading', { name: 'My Results' })).toBeVisible();
    await expect(page.getByRole('table')).toHaveCount(0);
    await expect(page.locator('h3').first()).toBeVisible();

    await page.getByRole('button', { name: 'Filters' }).click();
    const dialog = page.getByRole('dialog', { name: 'Filters' });
    await expect(dialog).toBeVisible();

    await dialog.getByLabel('Verification').selectOption('needs_review');
    await dialog.locator('[class*="dialogApply"]').click();
    await expect(dialog).toBeHidden();
    await expect(page).toHaveURL(/verification=needs_review/);
  });

  test('opens the mobile navigation menu and switches to French', async ({ page }) => {
    await page.goto('/results');
    await page.getByRole('button', { name: 'Open navigation menu' }).click();
    const menu = page.getByRole('dialog', { name: 'Main navigation' });
    await expect(menu).toBeVisible();
    await menu.getByRole('link', { name: 'Results' }).click();
    await expect(page).toHaveURL(/\/results/);

    await page.getByRole('button', { name: 'Open navigation menu' }).click();
    const reopened = page.getByRole('dialog', { name: 'Main navigation' });
    await expect(reopened).toBeVisible();
    await reopened.getByRole('button', { name: 'FR' }).click();
    await expect(page.locator('html')).toHaveAttribute('lang', 'fr');
    await expect(page.getByRole('heading', { name: 'Mes résultats' })).toBeVisible();
  });
});