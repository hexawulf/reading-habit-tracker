// e2e/assert-results.mjs
//
// A8: a passing Playwright exit code is not enough — a suite that skips its
// tests also exits 0. This reads the JSON report written by playwright.config.mjs
// and fails when anything was skipped, failed, flaky, or when fewer tests ran
// than the minimum for the mode (local or live).
//
// Usage: node e2e/assert-results.mjs [local|live]
//
// author: 0xWulf
// description: fail the E2E run on skipped / missing tests
// date modified: 2026-12-05

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));
export const REPORT =
  process.env.E2E_RESULTS_FILE || join(__dirname, '..', 'playwright-report', 'e2e-results.json');

// Minimum number of passed tests per mode. Raise these when tests are added;
// a drop below them means tests were removed, filtered out or not collected.
export const MIN_PASSED = { local: 23, live: 14 };

export function check(report, mode) {
  const s = report.stats || {};
  const problems = [];
  if ((s.unexpected || 0) > 0) problems.push(`${s.unexpected} failed`);
  if ((s.flaky || 0) > 0) problems.push(`${s.flaky} flaky`);
  if ((s.skipped || 0) > 0) problems.push(`${s.skipped} skipped (a required E2E run must not skip tests)`);
  if ((s.expected || 0) < MIN_PASSED[mode]) {
    problems.push(`only ${s.expected || 0} passed, expected at least ${MIN_PASSED[mode]} (${mode})`);
  }
  return problems;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const mode = process.argv[2] === 'live' ? 'live' : 'local';
  let report;
  try {
    report = JSON.parse(readFileSync(REPORT, 'utf8'));
  } catch (err) {
    console.error(`assert-results: cannot read ${REPORT}: ${err.message}`);
    process.exit(1);
  }
  const problems = check(report, mode);
  const s = report.stats || {};
  console.log(`assert-results (${mode}): passed=${s.expected} skipped=${s.skipped} failed=${s.unexpected} flaky=${s.flaky}`);
  if (problems.length > 0) {
    console.error(`assert-results: FAIL — ${problems.join('; ')}`);
    process.exit(1);
  }
  console.log('assert-results: PASS');
}
