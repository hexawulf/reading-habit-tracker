// e2e/auth.spec.mjs
//
// A8: local accounts end to end against the in-memory MongoDB of the E2E
// server: register → upload (saved to the account) → reload → data loads from
// the server → sign in from a second browser → delete → logout; the demo is
// never saved to an account; a v1.3.1-shaped account (cost-10 hash, no toRead)
// signs in and loads intact; accounts are isolated.
// LOCAL ONLY: these tests write. None is tagged @live, and the live write
// guard in support.mjs would fail them if they ever ran against the live site.
//
// Google sign-in is not covered here: it needs the Firebase popup, and the
// project rule is that tests never call the real Firebase project. The server
// side of /api/auth/google is covered by Jest with a stubbed verifyIdToken.
//
// author: 0xWulf
// description: E2E auth + account data tests (chromium, local only)
// date modified: 2026-12-05

import { test, expect, FIXTURE_CSV, uploadCsv, loadDemo, IS_LIVE } from './support.mjs';
import { LEGACY_USER, LEGACY_BOOKS } from './legacy-user.mjs';

const RUN = Date.now().toString(36);
const PASSWORD = 'e2e-password-1234';

test.skip(IS_LIVE, 'local-only: these tests write');
test.describe.configure({ mode: 'serial' });

async function openAuthDialog(page) {
  await page.goto('/');
  await page.locator('.user-avatar-button').click();
  await expect(page.locator('.auth-modal')).toBeVisible();
}

async function register(page, username) {
  await openAuthDialog(page);
  await page.getByRole('button', { name: 'Register', exact: true }).click();
  await page.getByPlaceholder('Username').fill(username);
  await page.getByPlaceholder('Password').fill(PASSWORD);
  await page.locator('.auth-modal button[type="submit"]').click();
  await expect(page.locator('.user-name-display')).toHaveText(username);
}

async function login(page, username, password) {
  await openAuthDialog(page);
  await page.getByRole('button', { name: 'Login', exact: true }).click();
  await page.getByPlaceholder('Username').fill(username);
  await page.getByPlaceholder('Password').fill(password);
  await page.getByRole('button', { name: 'Sign in with Username' }).click();
}

async function serverBooks(page) {
  const res = await page.request.get('/api/user/data');
  expect(res.status()).toBe(200);
  return res.json();
}

test.describe('local accounts (in-memory MongoDB)', () => {
  test('register → upload → reload → second browser → delete → logout', async ({ page, browser }) => {
    const user = `e2e_${RUN}`;
    await register(page, user);

    // Signed in, an upload is saved to the account.
    await uploadCsv(page, FIXTURE_CSV);
    await expect(page.locator('.stat-card.books-read .stat-value')).toHaveText('7');
    expect((await serverBooks(page)).readingData).toHaveLength(7);

    // Reload with an empty browser storage: the data comes from the server.
    await page.evaluate(() => { localStorage.removeItem('readingData'); localStorage.removeItem('stats'); });
    await page.reload();
    await expect(page.locator('.stat-card.books-read .stat-value')).toHaveText('7');

    // A second, separate browser context signs in and sees the same data.
    const other = await browser.newContext();
    const page2 = await other.newPage();
    await login(page2, user, PASSWORD);
    await expect(page2.locator('.user-name-display')).toHaveText(user);
    await expect(page2.locator('.stat-card.books-read .stat-value')).toHaveText('7');
    await other.close();

    // Delete the data from Data Management (confirm dialog).
    await page.getByRole('link', { name: 'Data Management', exact: true }).click();
    page.once('dialog', (d) => d.accept());
    await page.locator('.clear-button').click();
    await expect.poll(async () => (await serverBooks(page)).readingData.length).toBe(0);
    await page.goto('/');
    await expect(page.getByRole('button', { name: 'Try the demo library' }).first()).toBeVisible();

    // Logout ends the session server-side.
    await page.locator('.user-avatar-button').click();
    await page.locator('.dropdown-item', { hasText: 'Logout' }).click();
    await expect(page.locator('.user-name-display')).toHaveCount(0);
    expect((await page.request.get('/api/auth/status')).status()).toBe(401);
    expect((await page.request.get('/api/user/data')).status()).toBe(401);
  });

  test('the demo library is never saved to a signed-in account', async ({ page }) => {
    const user = `e2e_demo_${RUN}`;
    await register(page, user);
    const saves = [];
    page.on('request', (req) => {
      if (req.method() === 'POST' && req.url().endsWith('/api/user/data')) saves.push(req.postDataJSON());
    });
    await loadDemo(page);
    await expect(page.locator('.stat-card.books-read .stat-value')).toHaveText('148');
    for (const body of saves) {
      expect(body.readingData ?? [], 'no demo books in an account save').toHaveLength(0);
    }
    expect((await serverBooks(page)).readingData).toHaveLength(0);
    await page.reload();
    await expect(page.locator('.demo-badge')).toHaveCount(0);
  });

  test('a v1.3.1 account (cost-10 hash, no toRead) signs in and loads intact', async ({ page }) => {
    await login(page, LEGACY_USER.username, LEGACY_USER.password);
    await expect(page.locator('.user-name-display')).toHaveText(LEGACY_USER.username);
    await expect(page.locator('.stat-card.books-read .stat-value')).toHaveText(String(LEGACY_BOOKS));
    const data = await serverBooks(page);
    expect(data.readingData.map((b) => b.title)).toEqual(['Walden', 'Dracula', 'Ethan Frome']);
    expect(data.toRead).toEqual([]);
    expect(data.goals).toMatchObject({ yearly: 30, monthly: 3 });
    await page.getByRole('link', { name: 'To-Read Pile', exact: true }).click();
    await expect(page.getByText('Your pile is empty')).toBeVisible();
  });

  test('a wrong password is refused and another browser sees no account data', async ({ page, browser }) => {
    const alerts = [];
    page.on('dialog', (d) => { alerts.push(d.message()); d.dismiss(); });
    await login(page, LEGACY_USER.username, 'wrong-password');
    await expect.poll(() => alerts.length).toBe(1);
    expect(alerts[0]).toMatch(/invalid/i);
    expect((await page.request.get('/api/auth/status')).status()).toBe(401);

    const stranger = await browser.newContext();
    const res = await stranger.request.get('/api/user/data');
    expect(res.status()).toBe(401);
    await stranger.close();
  });
});
