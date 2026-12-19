import { readFileSync } from 'node:fs';
import type { InsightsResponse } from '../src/shared/api.ts';
import { expect, openDashboard, test } from './fixtures.ts';

const integer = (value: number) => value.toLocaleString('en-US');

test('shows the last 12 months, as the API reports them', async ({ page, request }) => {
  const api = (await (await request.get('/api/insights')).json()) as InsightsResponse;
  await openDashboard(page);

  const headcount = page.getByRole('article', { name: 'Headcount' });
  await expect(headcount).toContainText(integer(api.kpis.current.closingHeadcount));
  await expect(page.getByRole('article')).toHaveCount(6);
  for (const name of [
    'Headcount by month',
    'Hires and exits by month',
    'Attrition rate by department',
    'Tenure',
    'Absence rate by department and month',
  ]) {
    await expect(page.getByRole('region', { name, exact: true })).toBeVisible();
  }
  await expect(page.locator('.recharts-surface').first()).toBeVisible();
});

test('the skip link moves focus to the main content', async ({ page, isMobile }) => {
  test.skip(isMobile, 'Keyboard flow');
  await openDashboard(page);
  await page.keyboard.press('Tab');
  const skip = page.getByRole('link', { name: 'Skip to content' });
  await expect(skip).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('main')).toBeFocused();
});

test('filters by department and keeps the filter in a shared link', async ({ page, isMobile }) => {
  test.skip(isMobile, 'The phone layout has its own test');
  await openDashboard(page);
  await page.getByRole('button', { name: 'Department: All departments', exact: true }).click();
  await page.getByRole('checkbox', { name: 'Engineering' }).check();
  await page.keyboard.press('Escape');

  await expect(page).toHaveURL(/\?department=engineering$/);
  await expect(
    page.getByRole('button', { name: 'Remove filter Department: Engineering' }),
  ).toBeVisible();

  await page.reload();
  await expect(
    page.getByRole('button', { name: 'Department: Engineering', exact: true }),
  ).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL(/\/$/);
  await expect(
    page.getByRole('button', { name: 'Department: All departments', exact: true }),
  ).toBeVisible();
});

test('drills from a department into its locations and back', async ({ page }) => {
  await openDashboard(page);
  const attrition = page.getByRole('region', { name: 'Attrition rate by department', exact: true });
  await attrition.getByRole('button', { name: /Focus on Sales$/ }).click();

  await expect(page).toHaveURL(/\?department=sales&breakdown=location$/);
  await expect(
    page.getByRole('region', { name: 'Attrition rate by location', exact: true }),
  ).toBeVisible();
  await expect(page.getByRole('combobox', { name: 'Group by' })).toHaveValue('location');

  await page.goBack();
  await expect(
    page.getByRole('region', { name: 'Attrition rate by department', exact: true }),
  ).toBeVisible();
});

test('switches a chart to its table of values', async ({ page, request }) => {
  const api = (await (await request.get('/api/insights')).json()) as InsightsResponse;
  await openDashboard(page);
  const chart = page.getByRole('region', { name: 'Hires and exits by month', exact: true });
  await chart.getByRole('button', { name: 'table' }).click();
  const table = chart.getByRole('table');
  await expect(table.getByRole('row')).toHaveCount(api.trend.length + 1);
  const last = api.trend.at(-1);
  if (!last) throw new Error('no trend');
  await expect(table.getByRole('row').last()).toContainText(integer(last.hires));
});

test('sorts the breakdown and downloads it as CSV', async ({ page, isMobile }) => {
  await openDashboard(page, '/?breakdown=location');
  const table = page.getByRole('table', { name: /All indicators by location/ });
  const attrition = table.getByRole('columnheader', { name: /Attrition/ });
  await attrition.getByRole('button').click();
  await expect(attrition).toHaveAttribute('aria-sort', 'descending');

  test.skip(isMobile, 'Downloads are checked on desktop');
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Download CSV' }).click(),
  ]);
  expect(download.suggestedFilename()).toBe('kestrel-works-by-location-2025-12-to-2026-11.csv');
  const csv = readFileSync(await download.path(), 'utf8').replace(/^\uFEFF/, '');
  const lines = csv.trimEnd().split('\r\n');
  expect(lines[0]).toMatch(/^Location,Headcount at period end,/);
  expect(lines).toHaveLength(5 + 2);
  expect(lines.at(-1)).toMatch(/^All selected locations,/);
});

test('keeps the sort order in a shared link and through a drill-down', async ({ page }) => {
  await openDashboard(page);
  const header = (name: RegExp) =>
    page.getByRole('table', { name: /All indicators by/ }).getByRole('columnheader', { name });

  await header(/Attrition/)
    .getByRole('button')
    .click();
  await header(/Attrition/)
    .getByRole('button')
    .click();
  await expect(page).toHaveURL(/\?sort=attrition\.asc$/);
  await page.reload();
  await expect(header(/Attrition/)).toHaveAttribute('aria-sort', 'ascending');

  const attrition = page.getByRole('region', { name: 'Attrition rate by department', exact: true });
  await attrition.getByRole('button', { name: /Focus on Sales$/ }).click();
  await expect(page).toHaveURL(/\?department=sales&breakdown=location&sort=attrition\.asc$/);
  await expect(header(/Attrition/)).toHaveAttribute('aria-sort', 'ascending');

  await page.goBack();
  await page.goBack();
  await expect(page).toHaveURL(/\?sort=attrition\.desc$/);
  await expect(header(/Attrition/)).toHaveAttribute('aria-sort', 'descending');
});

test('on a phone, filters open in a sheet', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'Phone layout');
  await openDashboard(page);
  await page.getByRole('button', { name: 'Period and filters' }).click();
  const sheet = page.getByRole('dialog', { name: 'Filters' });
  await sheet.getByRole('combobox', { name: 'Period' }).selectOption({ label: 'Last 6 months' });
  await sheet.getByRole('button', { name: 'Location: All locations' }).click();
  await page.getByRole('checkbox', { name: 'Berlin' }).check();
  await page.keyboard.press('Escape');
  await expect(sheet).toBeVisible();

  await sheet.getByRole('button', { name: 'Show results' }).click();
  await expect(sheet).toBeHidden();
  await expect(page).toHaveURL(/from=2026-06&to=2026-11&location=berlin/);
  await expect(page.getByRole('button', { name: 'Period and filters, 1 active' })).toBeFocused();
  await expect(page.getByText('Kestrel Works · Jun 2026 – Nov 2026')).toBeVisible();
});

test('explains an unreadable link and cleans it up', async ({ page }) => {
  await page.goto('/?department=nowhere&from=2020-01');
  await expect(page.getByText('Parts of this link could not be read')).toBeVisible();
  await page.getByRole('button', { name: 'Clean up the link' }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByText('Parts of this link could not be read')).toBeHidden();
});
