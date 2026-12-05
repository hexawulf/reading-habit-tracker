// e2e/a11y.spec.mjs
//
// A8: axe-core WCAG 2.1 A/AA scans of every view in both themes (with the
// client-side demo library, so no upload is needed), the About modal and the
// sign-in dialog, plus 390 px layout checks with geometry: bounding boxes
// inside the viewport and elementFromPoint hit-tests on the key controls.
// All tests here only read (GET), so they are tagged @live.
//
// author: 0xWulf
// description: E2E accessibility + mobile geometry (chromium)
// date modified: 2026-12-05

import AxeBuilder from '@axe-core/playwright';
import { test, expect, LIVE, VIEWS, loadDemo } from './support.mjs';

const WCAG = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'];

// Collect every violation of every scanned screen, then assert once, so one
// run lists all problems (each node with its selector and contrast data).
async function scan(page, label, found) {
  // Scan the page at rest: pointer off the hover-expanding sidebar and off any
  // hovered button, CSS transitions (sidebar text fade, 0.3 s) finished.
  await page.mouse.move(700, 5);
  await page.waitForTimeout(450);
  const { violations } = await new AxeBuilder({ page }).withTags(WCAG).analyze();
  for (const v of violations) {
    for (const node of v.nodes) {
      const d = node.any?.[0]?.data;
      const extra = d && d.contrastRatio ? ` ${d.fgColor} on ${d.bgColor} = ${d.contrastRatio}:1` : '';
      found.push(`${label}: ${v.id} (${v.impact}) ${node.target.join(' ')}${extra}`);
    }
  }
}

async function setTheme(page, theme) {
  await page.goto('/');
  await page.evaluate((t) => localStorage.setItem('theme', t), theme);
  await page.reload();
  await expect.poll(() => page.evaluate(() => document.body.classList.contains('light-theme'))).toBe(theme === 'light');
}

for (const theme of ['dark', 'light']) {
  test.describe(`axe WCAG 2.1 AA — ${theme}`, () => {
    test(`empty state, every view with the demo, About and sign-in dialogs (${theme})`, LIVE, async ({ page }) => {
      test.setTimeout(120_000);
      const found = [];
      await setTheme(page, theme);
      await scan(page, `empty dashboard (${theme})`, found);

      await loadDemo(page);
      for (const view of VIEWS) {
        await page.getByRole('link', { name: view.link, exact: true }).click();
        await expect(page).toHaveURL(view.url);
        await expect(page.locator('h1, h2').filter({ hasText: view.heading }).first()).toBeVisible();
        await scan(page, `${view.link} (${theme})`, found);
      }

      await page.getByRole('link', { name: 'Top Authors', exact: true }).click();
      await page.locator('a.author-card-item').first().click();
      await expect(page).toHaveURL(/\/author\/.+/);
      await scan(page, `author drill-down (${theme})`, found);

      await page.locator('.about-icon').click();
      await expect(page.locator('.about-modal')).toBeVisible();
      await scan(page, `About modal (${theme})`, found);
      await page.keyboard.press('Escape');

      await page.locator('.user-avatar-button').click();
      await page.getByRole('button', { name: 'Login', exact: true }).click();
      await expect(page.getByPlaceholder('Username')).toBeVisible();
      await scan(page, `sign-in dialog (${theme})`, found);
      expect(found, `axe WCAG 2.1 AA violations (${theme})`).toEqual([]);
    });
  });
}

test.describe('390 px layout (geometry)', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  async function assertHittable(page, locator, label) {
    await expect(locator, label).toBeVisible();
    const box = await locator.boundingBox();
    expect(box, `${label} has a box`).not.toBeNull();
    expect(box.x, `${label} left edge inside`).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width, `${label} right edge inside`).toBeLessThanOrEqual(390 + 0.5);
    const hit = await locator.evaluate((el) => {
      const r = el.getBoundingClientRect();
      const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      return Boolean(top && (top === el || el.contains(top)));
    });
    expect(hit, `${label} is not covered by another element`).toBe(true);
  }

  test('header, sidebar and demo controls are inside the viewport and clickable', LIVE, async ({ page }) => {
    await page.goto('/');
    await assertHittable(page, page.locator('.about-icon'), 'About button');
    await assertHittable(page, page.locator('.theme-toggle-icon'), 'theme toggle');
    await assertHittable(page, page.locator('.user-avatar-button'), 'account button');
    await assertHittable(page, page.getByRole('button', { name: 'Try the demo library' }).first(), 'demo button');

    await loadDemo(page);
    await assertHittable(page, page.getByRole('button', { name: 'Clear demo' }), 'Clear demo');
    for (const view of VIEWS) {
      const link = page.getByRole('link', { name: view.link, exact: true });
      await link.scrollIntoViewIfNeeded();
      await assertHittable(page, link, `sidebar link ${view.link}`);
    }

    // Views with controls: search box and pace card stay inside the viewport.
    await page.getByRole('link', { name: 'Recent Books', exact: true }).click();
    await assertHittable(page, page.getByLabel('Search:'), 'book search');
    await page.getByRole('link', { name: 'Yearly Progress', exact: true }).click();
    await assertHittable(page, page.getByTestId('pace-to-goal'), 'pace card');

    const { scrollWidth, clientWidth } = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
    }));
    expect(scrollWidth, 'no horizontal page overflow').toBeLessThanOrEqual(clientWidth + 2);
  });
});
