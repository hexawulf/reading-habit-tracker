// e2e/live-guard.spec.mjs
//
// Proves the live write guard in support.mjs works, against the LOCAL test
// server (never the live site): a browser POST is aborted and recorded, GETs
// pass, and the guarded API context refuses writes without sending them.
//
// author: 0xWulf
// description: self-test of the live-site write guard
// date modified: 2026-12-05

import { test as base } from '@playwright/test';
import { expect, installLiveGuard, guardRequestContext } from './support.mjs';

base.describe('live write guard (self-test, local)', () => {
  base('browser: non-GET requests are aborted and recorded, GET passes', async ({ page }) => {
    const blocked = [];
    await installLiveGuard(page, blocked);
    await page.goto('/');
    const result = await page.evaluate(async () => {
      const get = await fetch('/healthz').then((r) => r.status, () => 'error');
      const post = await fetch('/api/user/data', { method: 'POST', body: '{}' })
        .then((r) => r.status, () => 'aborted');
      const del = await fetch('/api/user/data', { method: 'DELETE' }).then((r) => r.status, () => 'aborted');
      return { get, post, del };
    });
    expect(result).toEqual({ get: 200, post: 'aborted', del: 'aborted' });
    expect(blocked).toHaveLength(2);
    expect(blocked[0]).toMatch(/^POST .*\/api\/user\/data$/);
    expect(blocked[1]).toMatch(/^DELETE .*\/api\/user\/data$/);
  });

  base('API context: post/put/patch/delete/fetch(POST) throw, get works', async ({ request }) => {
    const guarded = guardRequestContext(request);
    for (const method of ['post', 'put', 'patch', 'delete']) {
      await expect(guarded[method]('/api/upload')).rejects.toThrow(/live guard: .* refused/);
    }
    await expect(guarded.fetch('/api/upload', { method: 'POST' })).rejects.toThrow(/live guard: POST/);
    const res = await guarded.get('/healthz');
    expect(res.status()).toBe(200);
    const res2 = await guarded.fetch('/healthz');
    expect(res2.status()).toBe(200);
  });
});
