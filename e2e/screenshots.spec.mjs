// e2e/screenshots.spec.mjs
//
// README screenshot capture (Phase 5), written as a Playwright spec so the
// runner boots and tears down the local E2E server automatically. It is skipped
// in normal runs and only executes when CAPTURE_SCREENSHOTS=1, e.g.:
//
//   CAPTURE_SCREENSHOTS=1 npm run test:e2e -- e2e/screenshots.spec.mjs
//
// It uses ONLY synthetic data: the built-in demo library and the
// readme-pile.csv fixture (guest upload, localStorage, never a real account),
// asserts the rendered DOM contains no private IPs / internal hostnames /
// personal emails, and writes into docs/screenshots/:
//   dashboard-dark.png, dashboard-light.png, yearly-pace-dark.png,
//   reading-stats-dark.png, recent-books-search-light.png, to-read-light.png,
//   mobile-yearly-dark.png
//
// author: 0xWulf
// description: synthetic-data README screenshots
// date modified: 2026-12-05

import { test, expect } from '@playwright/test';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { mkdirSync } from 'node:fs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, '..');
const PILE_CSV = join(__dirname, 'fixtures', 'readme-pile.csv');
const OUT_DIR = join(ROOT, 'docs', 'screenshots');

// Strings that must never appear in a committed screenshot's DOM text.
// The character-class trick ([p]iapps) keeps the literal internal host names
// and personal e-mails out of this public repo while still matching them.
const FORBIDDEN = [
  /192\.168\.\d{1,3}\.\d{1,3}/,
  /10\.\d{1,3}\.\d{1,3}\.\d{1,3}/,
  /[p]iapps\d?/i,
  /[l]inuxsvr|[d]s920|[d]s718|[b]rixhouse/i,
  /0x316aa@|[h]ex316aa@|[z]k@hexawulf/i,
];

async function assertNoLeak(page, label) {
  const text = await page.evaluate(() => document.body.innerText || '');
  for (const pat of FORBIDDEN) {
    expect(pat.test(text), `${pat} must not appear in ${label}`).toBe(false);
  }
}

const shot = async (page, name, opts = {}) => {
  await assertNoLeak(page, name);
  await page.screenshot({ path: join(OUT_DIR, `${name}.png`), ...opts });
};

async function setTheme(page, theme) {
  await page.goto('/');
  await page.evaluate((t) => localStorage.setItem('theme', t), theme);
  await page.reload({ waitUntil: 'networkidle' });
}

async function loadDemo(page) {
  await page.getByRole('button', { name: 'Try the demo library' }).first().click();
  await expect(page.locator('.demo-badge')).toBeVisible();
}

// Navigate in-app (a reload would drop the demo), then park the pointer off
// the hover-expand sidebar and any chart and let the chart animations finish.
async function go(page, link) {
  await page.getByRole('link', { name: link, exact: true }).click();
  const { width, height } = page.viewportSize();
  await page.mouse.move(width - 5, height - 5);
  await page.waitForTimeout(2500);
}

test.describe('README screenshots', () => {
  test.skip(process.env.CAPTURE_SCREENSHOTS !== '1', 'set CAPTURE_SCREENSHOTS=1 to capture');

  test.describe('desktop', () => {
    test.use({ viewport: { width: 1440, height: 900 } });

    test('demo library: dashboard, yearly pace, stats, search', async ({ page }) => {
      mkdirSync(OUT_DIR, { recursive: true });
      await setTheme(page, 'dark');
      await loadDemo(page);
      await page.mouse.move(1435, 895);
      await page.waitForTimeout(2500);
      await shot(page, 'dashboard-dark');
      await go(page, 'Yearly Progress');
      await shot(page, 'yearly-pace-dark');
      await go(page, 'Reading Stats');
      await shot(page, 'reading-stats-dark');

      await setTheme(page, 'light');
      await loadDemo(page);
      await page.mouse.move(1435, 895);
      await page.waitForTimeout(2500);
      await shot(page, 'dashboard-light');
      await go(page, 'Recent Books');
      await page.locator('#book-search').fill('jane');
      await page.waitForTimeout(500);
      await shot(page, 'recent-books-search-light');
    });

    test('to-read pile from a synthetic export', async ({ page }) => {
      await setTheme(page, 'light');
      await page.goto('/upload');
      await page.locator('input[type="file"]#file').setInputFiles(PILE_CSV);
      await page.getByRole('button', { name: 'Upload File' }).click();
      await expect(page.getByRole('heading', { name: 'Reading Dashboard' })).toBeVisible();
      await go(page, 'To-Read Pile');
      await expect(page.getByRole('heading', { name: 'To-Read Pile' })).toBeVisible();
      // Clip above the footer (the fixed sidebar overlaps its left edge).
      await shot(page, 'to-read-light', { clip: { x: 0, y: 0, width: 1440, height: 800 } });
    });
  });

  test.describe('phone', () => {
    test.use({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });

    test('yearly progress at 390 px', async ({ page }) => {
      await setTheme(page, 'dark');
      await loadDemo(page);
      await go(page, 'Yearly Progress');
      await shot(page, 'mobile-yearly-dark');
    });
  });
});
