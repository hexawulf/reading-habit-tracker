// e2e/perf.spec.mjs
//
// C1 (speed): the Firebase sign-in SDK and the Recharts chart pages are not in
// the first download. The sign-in code (Auth chunk, with Firebase) loads only
// when the sign-in dialog opens; a chart page's chunk loads on first visit.
// Read-only, so tagged @live.
//
// author: 0xWulf
// description: E2E lazy-loading checks (chromium)
// date modified: 2026-12-05

import { test, expect, LIVE } from './support.mjs';

function recordScripts(page) {
  const scripts = [];
  page.on('response', (res) => {
    if (res.request().resourceType() === 'script') scripts.push(new URL(res.url()).pathname);
  });
  return scripts;
}

const has = (scripts, name) => scripts.some((p) => new RegExp(`/assets/${name}-[\\w-]+\\.js$`).test(p));

test('sign-in code and chart pages load on demand, not on first load', LIVE, async ({ page }) => {
  const scripts = recordScripts(page);
  await page.goto('/upload');
  await expect(page.getByRole('heading', { name: /Upload/ }).first()).toBeVisible();
  await page.waitForLoadState('networkidle');
  expect(has(scripts, 'Auth'), 'Auth chunk must not load with the page').toBe(false);
  for (const chunk of ['YearlyProgress', 'MonthlyProgress', 'ReadingStats']) {
    expect(has(scripts, chunk), `${chunk} chunk must not load on /upload`).toBe(false);
  }

  await page.locator('.user-avatar-button').click();
  await expect(page.locator('.auth-modal').getByRole('button', { name: 'Login', exact: true })).toBeVisible();
  expect(has(scripts, 'Auth'), 'Auth chunk loads when the dialog opens').toBe(true);
  await page.keyboard.press('Escape');
  await page.mouse.click(5, 300);

  await page.getByRole('link', { name: 'Yearly Progress', exact: true }).click();
  await expect(page.locator('h1, h2').filter({ hasText: /Yearly|No Reading Data/ }).first()).toBeVisible();
  expect(has(scripts, 'YearlyProgress'), 'YearlyProgress chunk loads on first visit').toBe(true);
});
