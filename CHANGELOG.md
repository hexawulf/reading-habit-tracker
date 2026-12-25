# Changelog

## [Unreleased]

## [1.4.1] - 2026-12-26

Security and maintenance release. No feature changes and no data migration.

### Security
- Mongoose 9 with MongoDB driver 7.9 (was Mongoose 8 with driver 6.20), which fixes GHSA-qmhq-mh7j-xr7c
  (critical, SRV records could redirect `mongodb+srv://` traffic), GHSA-77w5-j825-v4qm (high, only with
  `timeoutMS`, which this app does not set) and GHSA-c5cf-gf4q-92vj (medium, OIDC only).

### Changed
- `npm test` runs Jest with `--experimental-vm-modules`: the new driver loads `os` with a dynamic
  `import()`, which Jest otherwise rejects, so every connection failed in tests (never in production).
- Routine updates: firebase-admin 14.7, express-rate-limit 8.7.6, Playwright 1.66, and dev tools
  (jsdom 31, globals 17, mongodb-memory-server 12).
- Shorter README with new screenshots; the reference part moved to `docs/DEVELOPMENT.md`.

### Added
- `/llms.txt` describes the app for AI search and agents.

## [1.4.0] - 2026-12-05

### Security
- Audit 2026-12-05 ([docs/security/SECURITY_AUDIT_2026-12-05.md](https://github.com/hexawulf/reading-habit-tracker/blob/main/docs/security/SECURITY_AUDIT_2026-12-05.md)),
  no open Critical or High findings:
  - Register, login and Google sign-in are rate limited (20 per 15 minutes
    per IP); before, only uploads were.
  - CORS fails closed: production without `CLIENT_URL` sends no CORS
    headers (before, it allowed `http://localhost:3000` with credentials).
  - An Origin check answers 403 to state-changing requests from a foreign
    origin.
  - Google ID tokens are checked for revocation.
  - 5xx responses never return internal error messages.
  - Saved data rejects `__proto__` / `constructor` keys and non-object stats.
  - CSV uploads stop at 100 000 rows.
  - bcrypt cost 10 → 12; login for an unknown user takes as long as a wrong
    password.
- CI and release fail on any high or critical `npm audit` advisory (root and
  client), with no exceptions: the client's dev-only cross-spawn is 7.1.2,
  which fixes three critical Windows-only advisories.

### Added
- **Try the demo library**: a synthetic library of public-domain classics,
  loaded in the browser only, with a "Demo data · Clear demo" badge in the
  header. Demo data is never saved to an account.
- **Signed, verifiable releases**: a `v*` tag runs the full gate (audit,
  lint, type gate, Jest, Vitest, build, E2E, tag = package.json version)
  before it publishes a server + client tarball, CycloneDX SBOMs (root and
  client) and `SHA256SUMS`, all with GitHub build-provenance attestations.
  CI dry-runs the asset steps and a lean `npm ci --omit=dev` install smoke on
  every pull request.
- **Runtime Firebase web config**: the client fetches `/config.json`
  (`FIREBASE_WEB_*` in the server `.env`), so one release build deploys
  anywhere.
- Type gate: `tsc --checkJs` over the server and `shared/` in CI.
- **Pace to goal** on Yearly Progress: the year-end projection at your
  current pace, and the books per week still needed for the yearly goal.
- **To-Read Pile** view (`/to-read`): books on the Goodreads `to-read` and
  `currently-reading` shelves, grouped by shelf with book and page totals.
  Uploads now keep those rows; signed-in users store them as
  `readingData.toRead`, guests under the `toRead` browser key. Accounts and
  browsers from 1.3.1 have no pile and load with an empty one (no migration
  needed, no data dropped).
- **Book search and filters** on Recent Books: title/author search
  (case- and accent-insensitive, every word must match), a read-year filter
  and a "No books match" state with Clear filters.

### Changed
- Major upgrades: Express 5, React 19, Recharts 3, react-icons 5, multer 2,
  connect-mongo 6 (sessions from 1.3.1 stay valid), Jest 30, supertest 7,
  ESLint 10. `dotenv` was dropped for Node's built-in
  `process.loadEnvFile`.

### Removed
- Clutter files, dead exports and fields, and the temporary stats
  recalculation tool. Internal host names and home paths are gone from the
  repository.

### Performance
- First load is about a third of the JavaScript it was: the entry bundle
  drops from 280.7 kB to 96.7 kB gzip. The sign-in dialog and the Firebase
  SDK (36 kB gzip) load when the dialog opens; the four chart pages and
  Recharts (about 145 kB gzip) load on first visit. All stylesheets still
  load up front in the same order, so no page looks different.

### Accessibility
- Header About, theme toggle and Logout are real buttons with accessible
  names and a visible focus ring; before, Tab skipped them.
- Every view, the About modal and the sign-in dialog pass axe-core WCAG 2.1
  A/AA in both themes. Contrast fixes: Recent Books header, sort and page
  buttons use the teal accent instead of green; the Clear Data button is
  red-700; the sign-in buttons are blue-700 (Google) and teal (username);
  the demo badge text is darker in light mode; details on the longest /
  shortest book cards are no longer dimmed; the Goodreads link on Upload is
  underlined in the theme link colour.

### Tests
- E2E grew from 8 guest smoke tests to 23 (local run): malformed CSV error state, demo
  library, 1.4.0 features, local register → upload → reload → second browser
  → delete → logout on in-memory MongoDB, demo never saved to an account, a
  v1.3.1 account and v1.3.1 browser storage load intact, wrong password,
  account isolation, axe WCAG 2.1 AA in both themes and 390 px geometry
  checks (bounding boxes and elementFromPoint hit-tests), keyboard use of the
  header, and on-demand loading of the sign-in and chart code.
- `npm run test:e2e` fails when any test is skipped or fewer than the
  expected number ran (`e2e/assert-results.mjs`), not only on failures.
- `npm run test:e2e:live` runs only the 14 read-only tests tagged `@live`; a
  guard aborts and fails on any non-GET request to the live site. Before
  1.4.0 the live suite's two guest-upload tests sent POST /api/upload to the
  live site (guest uploads are parsed in memory and not stored).

### Fixed
- Reading Stats "Books by Page Count" always said "No page data
  available." (it read a field the stats object never had). It now counts
  your books; books without a page count are left out.
- Data Management said your data "is not sent to any server". That is true
  for guests only; the copy now says what is stored for signed-in users and
  what Clear Data deletes.
- Negative "Number of Pages" values in a CSV are read as 0 instead of
  lowering page totals.
- A CSV that is not a Goodreads export (no `Title` / `Exclusive Shelf`
  column, or an empty file) is rejected with "Not a Goodreads export: …"
  instead of being accepted as an empty library.

## [1.3.1] - 2026-11-29

Teal UI refresh plus security guards for tests, the dev proxy and start-up.
The production API, routes, cookies and CSP are unchanged.

### Security
- Tests, the E2E suite and `connectMongo` under `NODE_ENV=test` accept only
  loopback `mongodb://` URIs and refuse `NODE_ENV=production`, so a test run
  can no longer reach the live Atlas database.
- The Vite dev `/api` proxy defaults to `:5093`, refuses the production port
  `:5003` unless `ALLOW_PROD_PROXY=1`, and `server.fs.allow` is limited to
  `../shared`.
- The unpinned `postinstall` hook is replaced by an explicit
  `npm run install-client` (`npm ci`), matching CI. Setup and deploy docs
  updated.
- `npm run test:e2e:live`, `ecosystem.config.js` and the deploy docs warn
  before touching production.
- The server fails fast when `SESSION_SECRET` is missing instead of falling
  back to a hard-coded secret.

### Fixed
- `/robots.txt` and `/sitemap.xml` are served as real files instead of the SPA
  shell.

### Changed
- UI recolor to the canonical 0xWulf teal palette shared with PiDeck, PiTasker,
  and CodePatchwork: slate surfaces, teal-700 actions (white text),
  teal-400 links in dark mode, and teal-700 links in light mode.
- Logo and favicons are the rounded teal tile with the MB mark
  (`#14B8A6` → `#0D9488`). `theme-color` is `#0D9488`.
- README screenshots recaptured from the synthetic Goodreads fixture so the
  dark dashboard, light dashboard, and monthly progress views show the teal UI.

## [1.3.0] - 2026-11-22

Tier-S parity pass: zero `npm audit` advisories, a modular server, supply-chain
hygiene and a Playwright E2E smoke suite. No HTTP route, status code, validation
limit, cookie setting or CSP changed.

### Security
- All production and development `npm audit` advisories cleared at both the root
  and `client/` (0 / 0, `--omit=dev` and full).
- Server: `firebase-admin` `13.10` → `14.5`, moved to the modular SDK
  (`firebase-admin/app`, `firebase-admin/auth`); `express` `4.18` → `4.22`.
- Client: replaced the `firebase` metapackage with modular `@firebase/app` and
  `@firebase/auth`; `react-router-dom` `6.14` → `7.18` (resolves
  `GHSA-337j-9hxr-rhxg`); `vitest` `2.1` → `5.1` (clears `esbuild` /
  `vite-node` / `tinypool` dev advisories). `REACT_APP_FIREBASE_*` env names are
  unchanged.
- Added `SECURITY.md` (supported versions, private disclosure, controls summary).

### Added
- Playwright E2E smoke suite (`npm run test:e2e`, `npm run test:e2e:live`):
  health and fail-closed API checks, guest CSV upload + dashboard + localStorage
  persistence across reload, 8-view sidebar navigation + author drill-down,
  theme toggle, About modal (open, attribution, Escape to close) and a mobile
  no-horizontal-overflow check, asserting zero page errors and zero `>=500`
  responses.
- `.github/dependabot.yml`: weekly grouped minor/patch updates for the server,
  the client and GitHub Actions.
- Fresh README screenshots captured from synthetic demo data only.

### Changed
- `server.js` split from a 662-line monolith into `src/routes/auth.js`,
  `src/routes/data.js` and `src/csv/goodreads.js`; `server.js` is now 220 lines.
  Every `/api/*` path, status code, limit and test export is unchanged.
- CI (`.github/workflows/ci.yml`): GitHub Actions SHA-pinned (checkout v7.0.1,
  setup-node v7.1.0), Node 24, `cancel-in-progress` only for pull requests, and
  a new Playwright E2E job.
- The About modal now closes on `Escape` (accessibility).

## [1.2.1] - 2026-11-22

Code cleanup and dependency reduction release (no behavior changes).

### Changed
- `client/src/lib/stats.js` now re-exports `shared/stats.js` directly instead of
  maintaining a 132-line duplicate copy (RH-09).
- `FileUpload.jsx` uploads Goodreads CSVs via native `fetch` with
  `credentials: 'include'`.
- Updated `README.md` project structure and frontend dependency list.

### Removed
- Removed unused `chart.js` and `react-chartjs-2` client dependencies (charts
  use Recharts) and `axios`.
- Removed duplicate root `public/` icons and `public/README.md` (byte-identical
  to `client/public/`, which Vite serves).

## [1.2.0] - 2026-11-18

Client build-tool release: the React client moves from Create React App
(react-scripts 5, unmaintained) to Vite. React and all client libraries stay on
their current majors (RH-07).

### Changed
- Client built with Vite instead of react-scripts: faster builds, hashed bundles
  under `/assets/`, build output still in `client/build` (RH-07).
- The 23 JSX-containing `client/src` files are now `.jsx`; the Firebase config
  reads `import.meta.env.REACT_APP_FIREBASE_*` via Vite's `envPrefix`, so the
  existing environment variable names keep working (RH-07).
- `server.js` serves and caches Vite's `/assets/` bundles (immutable, 1 year);
  the HTML shell stays `no-cache` and a missing `/assets/*` file returns 404
  (RH-07, RH-11).
- CI `client` job now runs lint and the client tests in addition to the build.
- About modal, README and version bumped to 1.2.0.

### Fixed
- The four client component tests (Header, Sidebar, Dashboard, TopAuthors) run
  again — now on Vitest + jsdom + Testing Library — and pass; they had never run
  under CRA (RH-07, RH-14).
- Google Fonts (Fira Code) load again: the Content-Security-Policy now allows
  `fonts.googleapis.com` (style-src) and `fonts.gstatic.com` (font-src) (RH-07).
- Dashboard no longer crashes on a null `stats` value before its loading/error
  guards (optional chaining) (RH-07).

### Removed
- `react-scripts` and its only consumers: the `eslintConfig` and `browserslist`
  blocks, the unused `web-vitals` dependency, and the `eject` script. Client
  production `npm audit`: 70 → 6 findings (RH-07).

## [1.1.0] - 2026-11-18

Security and quality release from the 2026-11-18 audit (PRs #36 and #37).

### Security
- Removed the anonymous `/api/stats` endpoint that exposed uploaded data (RH-01).
- Uploaded CSVs are parsed in memory and never written to disk (RH-01).
- Removed the Replit header login bypass (RH-03).
- Rate limit on uploads: 10 per 15 minutes per IP (RH-06).
- Session cookies are `secure`, `httpOnly` and `sameSite`, and work behind the proxy; the session is regenerated on login (RH-04).
- Auth request bodies are validated; error details are no longer leaked (RH-08).
- Helmet CSP, `x-powered-by` off, the server binds to 127.0.0.1, and it fails fast without required config (RH-12).
- Logs use user IDs instead of e-mail addresses (RH-13).

### Fixed
- Server-driven sign-in state and a real logout (RH-05).
- One shared stats module; the rating average ignores unrated books; goals are saved (RH-09).
- JSON body limit raised to 2 MB, with validation of the book list (RH-10).
- Correct cache headers for static assets and HTML; missing assets return 404 (RH-11).

### Changed
- Server dependencies pruned; Mongoose 8 and bcrypt 6 (RH-07, server part).
- Removed the "My files" routes and the Account page (RH-15).
- ESLint, a server test suite and GitHub Actions CI added; dead code removed (RH-14).

### Known follow-ups
- Client migration from react-scripts to Vite is deferred (RH-07).

## [1.0.0-secure] - 2025-07-08

Initial tagged release.
