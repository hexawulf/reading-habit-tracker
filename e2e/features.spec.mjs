// e2e/features.spec.mjs
//
// A8: error state for a malformed CSV, the demo library, the 1.4.0 features
// (to-read pile, book search and filters, pace to goal) and the guest
// browser-storage upgrade from 1.3.1.
// @live tests only read (GET) and use the client-side demo or browser storage;
// untagged tests upload and are local-only.
//
// author: 0xWulf
// description: E2E feature tests (chromium)
// date modified: 2026-12-05

import { test, expect, LIVE, BAD_CSV, PILE_CSV, uploadCsv, loadDemo } from './support.mjs';

const DEMO_BOOKS = 148;

test.describe('upload error state', () => {
  test('a CSV that is not a Goodreads export shows the error and stays on Upload', async ({ page }) => {
    await uploadCsv(page, BAD_CSV);
    await expect(page.locator('.error-message')).toHaveText(
      'Not a Goodreads export: missing column(s) Title, Exclusive Shelf',
    );
    await expect(page).toHaveURL(/\/upload$/);
    expect(await page.evaluate(() => localStorage.getItem('readingData'))).toBeNull();
  });
});

test.describe('1.4.0 features (pile fixture upload)', () => {
  test('to-read pile, accent-insensitive search, year filter and pace card', async ({ page }) => {
    await uploadCsv(page, PILE_CSV);
    await expect(page.getByRole('heading', { name: 'Reading Dashboard' })).toBeVisible();
    await expect(page.locator('.stat-card.books-read .stat-value')).toHaveText('4');

    await page.getByRole('link', { name: 'To-Read Pile', exact: true }).click();
    await expect(page.locator('.pile-summary')).toHaveText('3 books on your shelves · 3,381 pages total');
    const sections = page.locator('.pile-section h2');
    await expect(sections.nth(0)).toHaveText(/Currently Reading\s*1 · 1,276 pages/);
    await expect(sections.nth(1)).toHaveText(/To Read\s*2 · 2,105 pages/);
    await expect(page.locator('.pile-item')).toHaveCount(3);

    // The pile survives a reload (guest browser storage; saveData writes it
    // after an async auth check, so wait for it first).
    await expect
      .poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('toRead') || '[]').length))
      .toBe(3);
    await page.reload();
    await expect(page.locator('.pile-item')).toHaveCount(3);

    await page.getByRole('link', { name: 'Recent Books', exact: true }).click();
    const rows = page.locator('.books-table tbody tr');
    await expect(rows).toHaveCount(4);
    await page.getByLabel('Search:').fill('miserables');
    await expect(rows).toHaveCount(1);
    await expect(rows.first()).toContainText('Les Misérables');
    await page.getByLabel('Search:').fill('');
    await page.getByLabel('Year:').selectOption('2023');
    await expect(rows).toHaveCount(2);
    await page.getByLabel('Search:').fill('austen');
    await expect(page.getByRole('status')).toHaveText(/No books match these filters/);
    await page.getByRole('button', { name: 'Clear filters' }).click();
    await expect(rows).toHaveCount(4);

    await page.getByRole('link', { name: 'Yearly Progress', exact: true }).click();
    const pace = page.getByTestId('pace-to-goal');
    await expect(pace).toContainText(/Pace to Goal \(\d{4}\)/);
    await expect(pace).toContainText('projected by Dec 31 · goal 52');
  });
});

test.describe('demo library', () => {
  test('load from the empty state, label it, browse it, clear it — no writes', LIVE, async ({ page }) => {
    const writes = [];
    page.on('request', (req) => {
      if (req.method() !== 'GET' && req.method() !== 'HEAD') writes.push(`${req.method()} ${req.url()}`);
    });
    await loadDemo(page);
    await expect(page.locator('.demo-badge')).toContainText('Demo data');
    await expect(page.locator('.stat-card.books-read .stat-value')).toHaveText(String(DEMO_BOOKS));

    await page.getByRole('link', { name: 'Recent Books', exact: true }).click();
    await expect(page.locator('.results-summary')).toHaveText(`Showing 1-10 of ${DEMO_BOOKS} books`);
    await page.getByRole('link', { name: 'To-Read Pile', exact: true }).click();
    await expect(page.getByText('Your pile is empty')).toBeVisible();

    // The demo is never persisted: a reload shows the empty state again.
    expect(await page.evaluate(() => localStorage.getItem('readingData'))).toBeNull();
    await page.getByRole('button', { name: 'Clear demo' }).click();
    await expect(page.locator('.demo-badge')).toHaveCount(0);
    await page.goto('/');
    await expect(page.getByRole('button', { name: 'Try the demo library' }).first()).toBeVisible();
    expect(writes, 'the demo must not send any write request').toEqual([]);
  });
});

test.describe('upgrade from 1.3.1 (guest browser storage)', () => {
  test('1.3.1 keys (no toRead) load intact in 1.4.0', LIVE, async ({ page }) => {
    // Exactly the keys 1.3.1 wrote for a guest: readingData, stats, goalProgress.
    const books = [
      { title: 'Walden', author: 'Henry David Thoreau', myRating: 4, pages: 352, dateRead: '2025-04-02T00:00:00.000Z' },
      { title: 'Dracula', author: 'Bram Stoker', myRating: 5, pages: 418, dateRead: '2025-10-31T00:00:00.000Z' },
    ];
    await page.goto('/');
    await page.evaluate((b) => {
      localStorage.setItem('readingData', JSON.stringify(b));
      localStorage.setItem('stats', JSON.stringify({ totalBooks: b.length }));
      localStorage.setItem('goalProgress', JSON.stringify({ yearly: { current: 0, target: 52, percentage: 0 } }));
    }, books);
    await page.reload();
    await expect(page.locator('.stat-card.books-read .stat-value')).toHaveText('2');
    await page.getByRole('link', { name: 'Recent Books', exact: true }).click();
    await expect(page.locator('.books-table tbody tr')).toHaveCount(2);
    await page.getByRole('link', { name: 'To-Read Pile', exact: true }).click();
    await expect(page.getByText('Your pile is empty')).toBeVisible();
    // The stored 1.3.1 books are untouched.
    expect(JSON.parse(await page.evaluate(() => localStorage.getItem('readingData')))).toEqual(books);
  });
});
