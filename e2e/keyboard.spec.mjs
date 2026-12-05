// e2e/keyboard.spec.mjs
//
// D1: the header controls work from the keyboard alone. Before 1.4.0 About
// and the theme toggle were <span onClick>, so Tab skipped them. Read-only,
// so tagged @live.
//
// author: 0xWulf
// description: E2E keyboard checks for the header (chromium)
// date modified: 2026-12-05

import { test, expect, LIVE } from './support.mjs';

async function tabTo(page, label, max = 25) {
  for (let i = 0; i < max; i += 1) {
    await page.keyboard.press('Tab');
    const current = await page.evaluate(() => document.activeElement?.getAttribute('aria-label'));
    if (current && label.test(current)) return;
  }
  throw new Error(`Tab never reached a control named ${label}`);
}

test('Tab reaches the theme toggle and About; Space and Enter use them', LIVE, async ({ page }) => {
  await page.goto('/upload');
  await expect(page.getByRole('heading', { name: /Upload/ }).first()).toBeVisible();

  const wasLight = await page.evaluate(() => document.body.classList.contains('light-theme'));
  await tabTo(page, /Switch to (Light|Dark) Mode/);
  await page.keyboard.press('Space');
  await expect.poll(() => page.evaluate(() => document.body.classList.contains('light-theme'))).toBe(!wasLight);

  await page.goto('/upload');
  await tabTo(page, /About Reading Tracker/);
  const ring = await page.evaluate(() => getComputedStyle(document.activeElement).outlineStyle);
  expect(ring, 'focused header button shows a focus ring').not.toBe('none');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('dialog', { name: 'About Reading Habit Tracker' })).toBeVisible();
});
