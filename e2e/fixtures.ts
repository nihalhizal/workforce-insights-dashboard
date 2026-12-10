import { test as base, expect, type Page } from '@playwright/test';

/**
 * Every test fails if the page logs an error or an uncaught exception, which includes
 * Content Security Policy violations: the strict policy must hold on every flow.
 */
export const test = base.extend<{ page: Page }>({
  page: async ({ page }, use) => {
    const problems: string[] = [];
    page.on('console', (message) => {
      if (message.type() === 'error') problems.push(message.text());
    });
    page.on('pageerror', (error) => {
      problems.push(error.message);
    });
    await use(page);
    expect(problems, 'console errors on the page').toEqual([]);
  },
});

export { expect };

/** Opens the dashboard and waits until the figures and the charts are in. */
export async function openDashboard(page: Page, path = '/') {
  await page.goto(path);
  await expect(page.getByRole('heading', { level: 1, name: 'Workforce overview' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Key indicators' })).toBeVisible();
  await expect(page.getByRole('heading', { name: /^Comparison by/ })).toBeVisible();
  await expect(page.locator('[aria-busy="true"], .animate-pulse')).toHaveCount(0);
}
