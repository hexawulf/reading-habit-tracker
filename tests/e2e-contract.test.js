// A8 contract: the E2E run cannot pass by skipping tests, and the live run
// only collects @live tests behind the write guard. Plain string checks.
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');

describe('E2E wiring contract (A8)', () => {
  const pkg = JSON.parse(read('package.json'));

  test('npm run test:e2e checks the JSON report for skips and a minimum count', () => {
    expect(pkg.scripts['test:e2e']).toBe('playwright test --project=chromium && node e2e/assert-results.mjs local');
  });

  test('the live script runs only @live tests and checks the report in live mode', () => {
    const live = pkg.scripts['test:e2e:live'];
    expect(live).toMatch(/^node e2e\/warn-live\.mjs && /);
    expect(live).toContain('MYBOOKS_BASE_URL=https://mybooks.piapps.dev');
    expect(live).toContain('--grep @live');
    expect(live).toMatch(/&& node e2e\/assert-results\.mjs live$/);
  });

  test('playwright.config.mjs writes the report where assert-results reads it', () => {
    const config = read('playwright.config.mjs');
    expect(config).toContain("['json', { outputFile: 'playwright-report/e2e-results.json' }]");
    expect(read('e2e/assert-results.mjs')).toContain("join(__dirname, '..', 'playwright-report', 'e2e-results.json')");
  });

  test('assert-results fails on skipped, failed and flaky tests', () => {
    const src = read('e2e/assert-results.mjs');
    expect(src).toMatch(/s\.skipped \|\| 0\) > 0/);
    expect(src).toMatch(/s\.unexpected \|\| 0\) > 0/);
    expect(src).toMatch(/s\.flaky \|\| 0\) > 0/);
    expect(src).toMatch(/MIN_PASSED = \{ local: \d+, live: \d+ \}/);
  });

  test('every spec imports the guarded test from support.mjs (except the guard self-test)', () => {
    const specs = fs.readdirSync(path.join(root, 'e2e')).filter((f) => f.endsWith('.spec.mjs'));
    for (const f of specs) {
      if (f === 'live-guard.spec.mjs' || f === 'screenshots.spec.mjs') continue;
      expect(`${f}: ${read(`e2e/${f}`)}`).toMatch(/from '\.\/support\.mjs'/);
    }
  });

  test('CI e2e job and the release gate both run npm run test:e2e', () => {
    const ci = read('.github/workflows/ci.yml');
    const e2eJob = ci.slice(ci.indexOf('\n  e2e:'));
    expect(e2eJob).toContain('run: npm run test:e2e');
    expect(read('.github/workflows/release.yml')).toContain('run: npm run test:e2e');
    expect(ci).not.toMatch(/continue-on-error:\s*true/);
  });
});
