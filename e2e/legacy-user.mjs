// e2e/legacy-user.mjs
//
// The v1.3.1-shaped test account that e2e/start-test-server.mjs seeds into the
// in-memory MongoDB of an E2E run (A8 upgrade test). Test-only credentials for
// a throwaway database; they exist nowhere else.
//
// author: 0xWulf
// description: E2E legacy (1.3.1) account constants
// date modified: 2026-12-05

export const LEGACY_USER = { username: 'legacy131', password: 'legacy-131-password' };
export const LEGACY_BOOKS = 3;
