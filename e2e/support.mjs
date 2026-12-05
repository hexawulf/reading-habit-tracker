// e2e/support.mjs
//
// Shared Playwright fixtures and helpers for the mybooks E2E suite (A8).
//
// LIVE GUARD: when MYBOOKS_BASE_URL is set (npm run test:e2e:live), the live
// site must never receive a POST, PUT, PATCH or DELETE. Every test that
// imports `test` from here gets:
//   - a `page` whose non-GET/HEAD/OPTIONS requests are aborted in the browser
//     before they leave it, and the test fails at teardown listing them;
//   - a `request` (API context) whose post/put/patch/delete/fetch-with-a-
//     non-GET-method throw instead of sending.
// Only tests tagged @live run against the live site (the live script passes
// --grep @live); untagged tests may write (upload, register) and are local-only.
//
// author: 0xWulf
// description: E2E fixtures (live write guard) and helpers
// date modified: 2026-12-05

import { test as base, expect } from '@playwright/test';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));

export const IS_LIVE = Boolean(process.env.MYBOOKS_BASE_URL);
export const FIXTURE_CSV = join(__dirname, 'fixtures', 'sample-goodreads.csv');
export const PILE_CSV = join(__dirname, 'fixtures', 'pile-goodreads.csv');
export const BAD_CSV = join(__dirname, 'fixtures', 'not-goodreads.csv');
export const LIVE = { tag: '@live' };

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

/**
 * Abort every non-GET browser request and record it in `blocked`.
 * Exported so the guard itself is tested locally (live-guard.spec.mjs).
 */
export async function installLiveGuard(page, blocked) {
  await page.route('**/*', (route) => {
    const req = route.request();
    if (!SAFE_METHODS.has(req.method())) {
      blocked.push(`${req.method()} ${req.url()}`);
      return route.abort('blockedbyclient');
    }
    return route.continue();
  });
}

/** Wrap an APIRequestContext so writes throw instead of being sent. */
export function guardRequestContext(request) {
  const refuse = (method) => async (url) => {
    throw new Error(`live guard: ${method} ${url} refused (the live site only gets GET requests)`);
  };
  return new Proxy(request, {
    get(target, prop) {
      if (prop === 'post' || prop === 'put' || prop === 'patch' || prop === 'delete') {
        return refuse(String(prop).toUpperCase());
      }
      if (prop === 'fetch') {
        return async (url, options = {}) => {
          const method = String(options.method || 'GET').toUpperCase();
          if (!SAFE_METHODS.has(method)) return refuse(method)(url);
          return target.fetch(url, options);
        };
      }
      const value = target[prop];
      return typeof value === 'function' ? value.bind(target) : value;
    },
  });
}

export const test = base.extend({
  page: async ({ page }, use) => {
    const blocked = [];
    if (IS_LIVE) await installLiveGuard(page, blocked);
    await use(page);
    expect(blocked, `the live site must only receive GET requests:\n${blocked.join('\n')}`).toEqual([]);
  },
  request: async ({ request }, use) => {
    await use(IS_LIVE ? guardRequestContext(request) : request);
  },
});

export { expect };

/** Guest upload through the real UI (local only: it POSTs /api/upload). */
export async function uploadCsv(page, file) {
  await page.goto('/upload');
  await page.locator('input[type="file"]#file').setInputFiles(file);
  await page.getByRole('button', { name: 'Upload File' }).click();
}

/** Load the built-in demo library from the empty dashboard (client-side only). */
export async function loadDemo(page) {
  await page.goto('/');
  await page.getByRole('button', { name: 'Try the demo library' }).first().click();
  await expect(page.locator('.demo-badge')).toBeVisible();
}

/** The nine sidebar views: link text, URL and a heading to expect. */
export const VIEWS = [
  { link: 'Dashboard', url: /\/$/, heading: 'Reading Dashboard' },
  { link: 'Yearly Progress', url: /\/yearly-progress$/, heading: /Yearly/ },
  { link: 'Monthly Progress', url: /\/monthly-progress$/, heading: /Monthly/ },
  { link: 'Reading Stats', url: /\/reading-stats$/, heading: /Reading Stat/ },
  { link: 'Recent Books', url: /\/recent-books$/, heading: /Recent/ },
  { link: 'To-Read Pile', url: /\/to-read$/, heading: /To-Read Pile/ },
  { link: 'Top Authors', url: /\/top-authors$/, heading: /Top Authors/ },
  { link: 'Upload Data', url: /\/upload$/, heading: /Upload/ },
  { link: 'Data Management', url: /\/data-management$/, heading: /Data Management/ },
];
