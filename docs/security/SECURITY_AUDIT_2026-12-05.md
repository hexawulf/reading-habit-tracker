# Security Audit — Reading Habit Tracker (mybooks), 2026-12-05

Scope: `hexawulf/reading-habit-tracker` @ `integration/s-plus-1.4.0` (post A1/A4/A5/A9),
audited by Mistral Vibe in the `mybooks-s-plus` run. Method: the security-swarm-audit
layer model, verified line-by-line against the code; every finding below was reproduced
or disproved with a test in `tests/a2-hardening.test.js` (18 tests, failing-first on the
pre-fix code: `evidence/a2-fail-1.log`, 14 failed / 3 passed; passing after:
`evidence/a2-jest.log`, 18/18). No push/PR was made from this audit; fixes live on
`sec/a2-hardening`.

Never in scope, by rule: the live MongoDB Atlas database, the production `.env` /
`client/.env`, the real Firebase project, the production deploy. All tests run against
in-memory MongoDB on loopback (`src/safety.js` guards) and stubbed Firebase Admin.

## Findings

| ID | Severity | Layer | Finding | Status |
|---|---|---|---|---|
| A2-1 | High | auth | No rate limit on `/api/auth/{register,login,google}` — only `/api/upload` was limited; online brute force was possible | FIXED: 20 req / 15 min / IP on all three (`src/routes/auth.js`), test: 429 after cap |
| A2-2 | High | server hardening | CORS `origin` defaulted to `http://localhost:3000` even in production (observed echoed by the live site) with `credentials: true` | FIXED: fail closed — `CLIENT_URL` wins, production without it disables CORS, dev keeps localhost (`src/cors-origin.js`), tests pin all three cases |
| A2-3 | High | auth/CSRF | `SameSite=lax` alone does not stop POSTs from same-site subdomains; no Origin check on state-changing routes | FIXED: `originCheck` middleware 403s any POST/PUT/DELETE/PATCH whose `Origin` is neither same-origin nor `CLIENT_URL` (`src/middleware/originCheck.js`); decided: lax cookie stays, Origin check is the second layer; tests: foreign 403, same-origin/no-Origin allowed |
| A2-4 | Medium | auth | `verifyIdToken(token)` without `checkRevoked` — a token revoked via "sign out of all devices" stayed valid until expiry | FIXED: `verifyIdToken(token, true)`; test asserts the call args with a mocked Admin SDK |
| A2-5 | Medium | server hardening | Global error handler returned raw `err.message` on 500 — mongoose/multer internals could leak | FIXED: 5xx always answers the generic message, details stay in the server log (`server.js` `errorHandler`, exported and unit-tested); 4xx keep their client-safe message |
| A2-6 | Medium | data API | `POST /api/user/data` stored attacker-controlled keys: `__proto__`/`constructor` in book objects and an unvalidated `stats` value went straight into MongoDB | FIXED: `validateBooks` rejects dangerous keys per book, `validateStats` requires a plain object without dangerous keys (`src/routes/data.js`); tests: JSON `__proto__` book → 400 and nothing stored, array stats → 400, hostile CSV columns → no `Object.prototype` pollution (csv-parser drops such rows; the parser additionally reads only known column names) |
| A2-7 | Medium | upload/CSV | No row cap: a 5 MB CSV of millions of tiny rows could exhaust CPU/memory (DoS) | FIXED: row cap (default 100 000, `MAX_CSV_ROWS` overridable for tests) aborts parsing with a 400 "too many rows" (`src/csv/goodreads.js`); test with `MAX_CSV_ROWS=5` |
| A2-8 | Low | auth | bcrypt cost 10 | FIXED: cost 12 (`BCRYPT_COST`); test asserts stored hashes start `$2b$12$` |
| A2-9 | Low | auth | Timing-based user enumeration on login | FIXED: unknown user burns a dummy `bcrypt.compare` before the same generic 401; test asserts identical 401 bodies for unknown-user vs wrong-password; operator-injection bodies (`{$gt:''}`) → 400 before any query (regression test) |
| A2-10 | Low | auth | Registration reveals whether a username is taken | ACCEPTED (documented): usernames are not secrets, the endpoint is now rate-limited (A2-1), and a distinct message is needed for usable UX. Login never enumerates (A2-9). |
| A2-11 | Info | client | XSS paths: no `dangerouslySetInnerHTML`/`innerHTML` in `client/src` (grep `a2-grep-xss.log`); book titles/authors render as React text nodes | VERIFIED SAFE, no change |
| A2-12 | Info | server hardening | CSP has no `'unsafe-eval'`/inline scripts; `style-src 'unsafe-inline'` is required by React inline `style` attributes and Recharts — kept, documented | VERIFIED, no change (never weaken) |
| A2-13 | Info | sessions | Session is regenerated on register/login/google (no fixation), cookie is httpOnly + lax + secure-in-prod, logout destroys the session and clears the cookie; connect-mongo 6 TTL 14 d | VERIFIED SAFE (existing tests `auth.test.js`, `connect-mongo-upgrade.test.js`) |
| A2-14 | Info | data API | Authorisation: every `/api/user/data` route checks `req.session.userId` and loads only that user; mass assignment is impossible (only `readingData`/`stats`/`goalProgress.*.target` are read from the body); body cap 2 MB, book cap 20 000 | VERIFIED SAFE (existing tests `user-data.test.js`) |
| A2-15 | Info | upload | multer 2 (1.4.5-lts CVEs cleared in A4), memory storage only — CSVs never touch disk; 5 MB cap; CSV-only filter; upload rate limit 10/15 min | VERIFIED SAFE |
| A2-16 | Info | supply chain | Root: 0 critical/high after A4 (websocket-driver pinned `^0.8.3` via overrides; cross-spawn pinned `^8.0.0`); client dev chain cross-spawn excepted in `scripts/audit-gate.mjs` with expiry 2027-06-01; CI audit gate (`ci/audit-gate`) fails the build at `--audit-level=high` | VERIFIED via `evidence/int3-auditgate.log` / `evidence/a2-audit.log` |
| A2-17 | Info | logs | Winston logs user ids and `req.ip`, never passwords/tokens; 4xx logged at warn, 5xx with stack server-side only | VERIFIED SAFE |
| A2-18 | Info | trust proxy | `trust proxy = 1` is correct behind the single nginx proxy; rate limiters and `req.ip` see the real client | VERIFIED SAFE |

## Open items

- None above Medium. The client dev-only cross-spawn exception (A2-16) was
  removed on 2026-12-05 before the 1.4.0 release: the client lockfile now has
  cross-spawn 7.1.2, which fixes all three advisories, and the audit gate has
  no exceptions left (root and client: 0 critical/high).
- GAP-10 (GitHub ruleset, Dependabot alerts, private vulnerability reporting) is the
  operator's; exact `gh api --input` JSON bodies are in FINAL-REPORT.md and are never run
  by this agent.

## Verification

- Failing-first: `evidence/a2-fail-1.log` (14 failed / 3 passed, exit 1) on
  `integration/s-plus-1.4.0` before the fixes.
- Passing: `evidence/a2-jest.log` (18/18), full suite `evidence/a2-jest-full.log`
  (10 suites, 65 tests, exit 0), lint `evidence/a2-lint.log` (0), type gate
  `evidence/a2-tsc.log` (0).
