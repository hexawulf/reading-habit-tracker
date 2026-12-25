<div align="center">

# 📚 Reading Habit Tracker

**Turn your Goodreads export into a reading dashboard: stats, goals, pace and your to-read pile.**

[![Release](https://img.shields.io/github/v/release/hexawulf/reading-habit-tracker?color=0f766e)](https://github.com/hexawulf/reading-habit-tracker/releases/latest)
[![CI](https://github.com/hexawulf/reading-habit-tracker/actions/workflows/ci.yml/badge.svg)](https://github.com/hexawulf/reading-habit-tracker/actions/workflows/ci.yml)
[![Node.js](https://img.shields.io/badge/Node.js-24-339933?logo=node.js&logoColor=white)](https://nodejs.org)
[![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)](https://react.dev)
[![Express](https://img.shields.io/badge/Express-5-000000?logo=express&logoColor=white)](https://expressjs.com)
[![License](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

[**Open the app →**](https://mybooks.piapps.dev) · [Try the demo](#-try-it-in-10-seconds) · [Releases](https://github.com/hexawulf/reading-habit-tracker/releases) · [Security](SECURITY.md) · [Developer guide](docs/DEVELOPMENT.md)

<img src="docs/screenshots/dashboard-dark.png" alt="Reading dashboard, dark theme, demo library" width="860">

</div>

## ⚡ Try it in 10 seconds

Open <https://mybooks.piapps.dev> and click **Try the demo library**. A synthetic library
loads in your browser only: no upload, no account. **Clear demo** in the header removes it.

To use your own data, export your library from Goodreads (**My Books → Import and Export →
Export Library**) and upload the CSV. Sign in with Google or a username only if you want the
library on more than one device.

## ✨ Features

| | |
|---|---|
| 📊 **Dashboard** | Totals, books per month, pages per day, average rating and length |
| 🎯 **Pace to Goal** | Year-end projection at your current pace and the books per week you still need |
| 📅 **Yearly & monthly progress** | Trends, year-over-year growth, goal vs. actual |
| 🔖 **To-Read Pile** | Your `to-read` and `currently-reading` shelves with book and page totals |
| 🔎 **Search & filters** | Title/author search (accent-insensitive), rating and year-read filters |
| 👤 **Authors & ratings** | Top authors with drill-down, rating distribution, books by page count |
| 🧪 **Demo library** | Every view without an export or an account |
| 🔐 **Optional sign-in** | Google or username; guests keep everything in the browser |
| 🌗 **Themes & access** | Dark and light, WCAG 2.1 AA contrast (axe-checked), keyboard-friendly, works at 390 px |

## 📸 Screenshots

<table>
  <tr>
    <td><img src="docs/screenshots/yearly-pace-dark.png" alt="Yearly progress with Pace to Goal"></td>
    <td><img src="docs/screenshots/to-read-light.png" alt="To-Read Pile"></td>
  </tr>
  <tr>
    <td align="center"><sub>Yearly progress with Pace to Goal</sub></td>
    <td align="center"><sub>To-Read Pile</sub></td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/recent-books-search-light.png" alt="Recent books with search"></td>
    <td><img src="docs/screenshots/reading-stats-dark.png" alt="Reading statistics"></td>
  </tr>
  <tr>
    <td align="center"><sub>Search and filters</sub></td>
    <td align="center"><sub>Ratings and books by page count</sub></td>
  </tr>
</table>

<p align="center">
  <img src="docs/screenshots/dashboard-light.png" alt="Dashboard, light theme" width="560">
  &nbsp;
  <img src="docs/screenshots/mobile-yearly-dark.png" alt="Yearly progress on a phone" width="180">
</p>

<sub>All screenshots use synthetic data (the demo library and a test export), never a real reading history.
Regenerate them with <code>CAPTURE_SCREENSHOTS=1 npx playwright test e2e/screenshots.spec.mjs</code>.</sub>

## 🔒 Privacy

Your CSV is parsed **in memory** and never written to disk. As a guest, the result goes back to
your browser and nothing is stored on the server. Signed in, only the parsed book list, to-read
pile, stats and goals are stored with your account; **Clear Data** deletes them.

## 🚀 Quick start

```bash
git clone https://github.com/hexawulf/reading-habit-tracker.git && cd reading-habit-tracker
npm ci --ignore-scripts && npm rebuild bcrypt && npm run install-client
cp .env.example .env        # MONGO_URI, SESSION_SECRET, Firebase Admin + FIREBASE_WEB_* values
PORT=5093 npm run dev       # API on :5093
cd client && npm run dev    # second terminal: UI on http://localhost:3000
```

Node 22+ (24 in CI), a MongoDB database and, for Google sign-in, a Firebase project. All
variables, scripts, the API and the project layout are in the [developer guide](docs/DEVELOPMENT.md).

## 🧪 Quality

```bash
npm test                          # Jest + supertest on an in-memory MongoDB
cd client && npm test             # Vitest + Testing Library
npm run test:e2e                  # Playwright: 23 tests incl. axe WCAG 2.1 AA, both themes, 390 px
```

`npm run test:e2e` fails on any skipped or flaky test, not only on failures. CI also runs an
audit gate (no high or critical advisories), a type gate, the release dry run and a lean
production-install smoke on every pull request.

## 📦 Releases and verification

A `v*` tag runs [`release.yml`](.github/workflows/release.yml): every gate runs **before** anything is
published. Each release ships a server + client tarball, CycloneDX SBOMs (server and client) and
`SHA256SUMS`, all with a GitHub build-provenance attestation.

```bash
V=v1.4.1
gh release download "$V" --repo hexawulf/reading-habit-tracker --dir "rht-$V" && cd "rht-$V"
sha256sum -c SHA256SUMS
gh attestation verify "reading-habit-tracker-$V.tar.gz" --repo hexawulf/reading-habit-tracker
```

Deployment from the verified tarball (PM2 + reverse proxy, with rollback) is in the
[developer guide](docs/DEVELOPMENT.md#-deployment).

## 🛡️ Security

Audited 2026-12-05 ([report](docs/security/SECURITY_AUDIT_2026-12-05.md)) with no open Critical
or High findings: rate-limited sign-in, an Origin check on every write, fail-closed CORS, bcrypt 12,
CSP, upload caps. Report vulnerabilities privately, see [SECURITY.md](SECURITY.md).

## 📜 Version History

| Version | Date | Highlights |
|---|---|---|
| **1.4.1** | 2026-12 | Security update: Mongoose 9 with MongoDB driver 7.9, which fixes one critical, one high and one medium driver advisory; routine dependency updates |
| **1.4.0** | 2026-12 | Try-the-demo library; To-Read Pile, book search and filters, pace to goal; security audit fixes (sign-in rate limits, Origin check, fail-closed CORS, bcrypt 12); attested releases with SBOMs; React 19 + Express 5; first-load JS 281 → 97 kB gzip; WCAG 2.1 AA contrast and keyboard header; 23-test E2E suite with a live write guard |
| **1.3.1** | 2026-11 | Canonical teal UI (slate surfaces, teal actions, MB favicons); test/dev guards that keep tests off the live database; fail-fast `SESSION_SECRET`; explicit `install-client` instead of `postinstall`; real `robots.txt` + `sitemap.xml` |
| **1.3.0** | 2026-11 | Zero `npm audit` advisories (root + client); modular `server.js` (routers + CSV module); modular Firebase SDKs; React Router 7; SHA-pinned CI on Node 24 + Dependabot + `SECURITY.md`; Playwright E2E smoke suite |

Older releases and full notes: [CHANGELOG.md](CHANGELOG.md).

## 📄 License

MIT, see [LICENSE](LICENSE). Made by Erling Wulf Weinreich (0xWulf) · dev@0xwulf.dev
