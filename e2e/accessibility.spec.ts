import type { Page } from '@playwright/test';
import { expectNoAxeViolations } from './axe.ts';
import { expect, openDashboard, test } from './fixtures.ts';

/**
 * WCAG 2.2 AA with axe for every state of the dashboard, and reflow: at 320 CSS pixels
 * (a 1280 px window zoomed to 400 %) the page must not scroll sideways. Wide tables and the
 * heatmap scroll inside their own region.
 */
const STATES: { name: string; path: string }[] = [
  { name: 'default view', path: '/' },
  { name: 'grouped by level, two years', path: '/?breakdown=level&from=2024-12&to=2026-11' },
  // Rates and the tenure chart are withheld for this group of fewer than five people.
  {
    name: 'withheld small group',
    path: '/?from=2026-11&to=2026-11&department=finance&location=austin&level=l5',
  },
];

async function horizontalOverflow(page: Page) {
  return page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
}

for (const { name, path } of STATES) {
  test(`${name} passes axe`, async ({ page }) => {
    await openDashboard(page, path);
    await expectNoAxeViolations(page);
    expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
  });
}

test('table views pass axe', async ({ page }) => {
  await openDashboard(page);
  for (const toggle of await page.getByRole('button', { name: 'table', exact: true }).all()) {
    await toggle.click();
  }
  await expect(page.getByRole('table')).toHaveCount(6);
  await expectNoAxeViolations(page);
});

test('the empty state passes axe', async ({ page }) => {
  await page.goto('/?department=design&level=l5&location=remote&employmentType=fixed-term');
  await expect(page.getByText('No one matches these filters')).toBeVisible();
  await expectNoAxeViolations(page);
});

test('an open filter list passes axe', async ({ page, isMobile }) => {
  test.skip(isMobile, 'The sheet test covers phones');
  await openDashboard(page);
  await page.getByRole('button', { name: 'Level: All levels' }).click();
  await expect(page.getByRole('checkbox', { name: 'L1 · Associate' })).toBeVisible();
  await expectNoAxeViolations(page);
});

test('the open filter sheet passes axe and locks the page behind it', async ({
  page,
  isMobile,
}) => {
  test.skip(!isMobile, 'Phone layout');
  await openDashboard(page);
  await page.getByRole('button', { name: 'Period and filters' }).click();
  await expect(page.getByRole('dialog', { name: 'Filters' })).toBeVisible();
  await expectNoAxeViolations(page);
  // The scroll lock's CSS arrives despite the strict CSP (no inline <style> allowed).
  expect(await page.evaluate(() => getComputedStyle(document.body).overflow)).toBe('hidden');
});

test.describe('reflow at 320 CSS pixels', () => {
  test.skip(({ isMobile }) => isMobile, 'Covered once, on the desktop project');
  test.use({ viewport: { width: 320, height: 640 } });

  for (const { name, path } of STATES) {
    test(`${name} does not scroll sideways`, async ({ page }) => {
      await openDashboard(page, path);
      expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
      await expectNoAxeViolations(page);
    });
  }
});
