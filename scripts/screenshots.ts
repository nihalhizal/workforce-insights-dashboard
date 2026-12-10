/**
 * Captures the README screenshots from the production build.
 *
 *   npm run build && npm run screenshots
 *
 * Writes PNG files to docs/screenshots/. The data comes from a fixed seed, so the pictures
 * are the same on every run.
 */
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { chromium, devices, type Locator, type Page } from '@playwright/test';

const PORT = '4183';
const BASE_URL = `http://localhost:${PORT}`;
const OUT = 'docs/screenshots';

async function startServer() {
  const server = spawn(
    process.execPath,
    ['src/server/node.ts', '--static', 'dist', '--port', PORT],
    {
      stdio: 'ignore',
    },
  );
  for (let attempt = 0; attempt < 100; attempt++) {
    try {
      if ((await fetch(`${BASE_URL}/api/health`)).ok) return server;
    } catch {
      // not up yet
    }
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  server.kill();
  throw new Error('The production server did not start. Did you run `npm run build`?');
}

async function open(page: Page, path: string) {
  await page.goto(`${BASE_URL}${path}`);
  await page.getByRole('heading', { name: /^Comparison by/ }).waitFor();
  await page
    .locator('[aria-busy="true"], .animate-pulse')
    .first()
    .waitFor({ state: 'detached' })
    .catch(() => undefined);
  await page.mouse.move(0, 0);
}

async function shoot(target: Page | Locator, name: string) {
  const path = `${OUT}/${name}.png`;
  await target.screenshot({ path, animations: 'disabled' });
  console.log(`Wrote ${path}`);
}

mkdirSync(OUT, { recursive: true });
const server = await startServer();
const browser = await chromium.launch();
try {
  const desktop = await browser.newPage({
    viewport: { width: 1440, height: 900 },
    deviceScaleFactor: 2,
  });
  await open(desktop, '/');
  await shoot(desktop, 'overview');

  await shoot(desktop.locator('section[aria-labelledby="trends-heading"]'), 'trends');
  await shoot(desktop.locator('section[aria-labelledby="groups-heading"]'), 'comparison');

  // Drill-down: Sales, compared by location.
  await desktop.getByRole('button', { name: /Focus on Sales$/ }).click();
  await desktop.getByRole('heading', { name: 'Comparison by location' }).waitFor();
  await desktop
    .locator('[aria-busy="true"]')
    .first()
    .waitFor({ state: 'detached' })
    .catch(() => undefined);
  await desktop.mouse.move(0, 0);
  await shoot(desktop.locator('section[aria-labelledby="groups-heading"]'), 'drill-down');

  // Privacy: a group smaller than five people.
  await open(desktop, '/?from=2026-11&to=2026-11&department=finance&location=austin&level=l5');
  await shoot(desktop, 'withheld');

  const phone = await browser.newPage({ ...devices['iPhone 15'] });
  await open(phone, '/');
  await shoot(phone, 'mobile');
  await phone.getByRole('button', { name: 'Period and filters' }).click();
  await phone.getByRole('dialog', { name: 'Filters' }).waitFor();
  await shoot(phone, 'mobile-filters');
} finally {
  await browser.close();
  server.kill();
}
