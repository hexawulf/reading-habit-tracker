<div align="center">

# 📚 Reading Habit Tracker

**Visualize your reading life — powered by your Goodreads export.**

[![Node.js](https://img.shields.io/badge/Node.js-≥22.0-339933?logo=node.js&logoColor=white)](https://nodejs.org)
[![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)](https://reactjs.org)
[![Vite](https://img.shields.io/badge/Vite-6-646CFF?logo=vite&logoColor=white)](https://vitejs.dev)
[![MongoDB](https://img.shields.io/badge/MongoDB-Atlas-47A248?logo=mongodb&logoColor=white)](https://mongodb.com)
[![License](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

[**Live app →**](https://mybooks.piapps.dev) · [**Releases**](https://github.com/hexawulf/reading-habit-tracker/releases) · [**Security**](SECURITY.md)

</div>

---

## What it does

Upload the CSV you export from Goodreads and the app turns it into a dashboard:
totals, reading by year and month, your top authors, how your ratings break down,
your reading pace, your pace to this year's goal and your to-read pile. You can use
it signed out, or sign in (Google or username and password) to save your data to
your account and see it on another device.

### Try the demo

No Goodreads export at hand? Open <https://mybooks.piapps.dev> and click **Try
the demo library** on the dashboard or the Upload page. It loads a synthetic
library of public-domain classics into your browser only: nothing is uploaded,
no account is needed, and **Clear demo** in the header removes it again.

### Privacy

Your uploaded CSV is parsed **in memory** on the server and is **never written to
disk**. If you are signed out, the result is sent back to your browser and
nothing is stored on the server. If you sign in, only the parsed book list, your
to-read pile, the computed stats and your goals are stored with your account in
the database; the original file is not kept. **Clear Data** deletes them.

---

## 📸 Screenshots

> Captured from synthetic demo data (public-domain classics), not real reading history.

| Dashboard (dark) | Dashboard (light) |
|---|---|
| ![Dashboard, dark theme](docs/screenshots/dashboard-dark.png) | ![Dashboard, light theme](docs/screenshots/dashboard-light.png) |

![Monthly progress](docs/screenshots/monthly-progress.png)

---

## ✨ Features

| Feature | Description |
|---|---|
| 📤 **Goodreads CSV Import** | Upload your library export and visualize it immediately; a file that is not a Goodreads export is rejected with a clear message |
| 🧪 **Demo Library** | Try every view with synthetic data, without an export or an account |
| 📊 **Interactive Dashboard** | Bar and pie charts plus key-stat cards |
| 📅 **Yearly & Monthly Progress** | Reading trends and a year-over-year comparison |
| 👤 **Author Statistics** | Your most-read authors, with per-author book lists |
| ⭐ **Rating Distribution** | How your ratings spread across your library |
| 🏃 **Reading Pace** | Books/month and pages/day from real date ranges |
| 🎯 **Pace to Goal** | Year-end projection at your current pace, and how many books a week you still need |
| 🔖 **To-Read Pile** | Your Goodreads to-read and currently-reading shelves, with book and page totals |
| 🔎 **Book Search & Filters** | Search the book list by title or author (accent-insensitive), filter by rating and year read |
| 🔐 **Optional Sign-In** | Google (Firebase popup) or username and password; use it signed out too |
| 💾 **Per-user Storage** | Signed-in data saved in MongoDB; guests keep data in the browser |
| 🌗 **Dark / Light Theme** | Slate surfaces with the canonical 0xWulf teal, and a light-mode toggle |
| 📱 **Responsive Design** | Works on desktop and on a 390 px phone |
| ♿ **Accessible** | WCAG 2.1 AA colour contrast in both themes (axe-checked in E2E); every header control works from the keyboard |

---

## 🛠️ Tech Stack

### Backend
| Package | Version | Purpose |
|---|---|---|
| **Node.js** | ≥ 22 (CI and releases on 24) | Runtime |
| **Express** | 5 | HTTP server & REST API |
| **Mongoose** | 8 | MongoDB ODM |
| **MongoDB Atlas** | — | Cloud database (accounts & reading data) |
| **Firebase Admin SDK** | 14 | Server-side Google ID-token verification, with revocation check |
| **express-session + connect-mongo** | 6 | Sessions stored in MongoDB (14-day TTL) |
| **multer** | 2 | CSV upload, in memory, 5 MB cap, CSV only |
| **csv-parser** | 3 | Streaming Goodreads CSV parsing (header check, 100 000-row cap) |
| **dayjs** | 1 | Flexible date parsing |
| **bcrypt** | 6 | Password hashing for local accounts (cost 12) |
| **helmet** | 8 | Security headers / CSP |
| **express-rate-limit** | 8 | Sign-in (20 / 15 min / IP) and upload (10 / 15 min / IP) limits |
| **winston** | 3 | Structured JSON logging |

### Frontend
| Package | Version | Purpose |
|---|---|---|
| **React** | 19 | UI framework |
| **Vite** | 6 | Build tool and dev server; chart pages and sign-in load as separate chunks |
| **React Router** | 7 | Client-side routing / SPA navigation |
| **Recharts** | 3 | Bar, line and pie charts |
| **Firebase SDK** | `@firebase/app` + `@firebase/auth` | Client-side Google Sign-In (popup, modular SDK), loaded when the sign-in dialog opens |
| **react-icons** | 5 | Icon set |
| **Vitest + Testing Library** | — | Component tests (jsdom) |
| **Playwright + axe-core** | 1.65 / 4.14 | End-to-end and accessibility tests (Chromium) |
| **Custom CSS** | — | Slate + canonical teal (`#14B8A6` / `#0D9488` / `#0F766E`) |

### Infrastructure
| Component | Detail |
|---|---|
| **PM2** | Process manager (app name `mybooks`) |
| **nginx** | Reverse proxy → `http://127.0.0.1:5003`, TLS termination |
| **Host** | Self-hosted Linux server behind nginx (TLS) |
| **Live URL** | `https://mybooks.piapps.dev` |

---

## 📁 Project Structure

```
reading-habit-tracker/
├── server.js                  # Express app assembly, security, static serving
├── ecosystem.config.js        # PM2 deployment config
├── playwright.config.mjs      # Playwright E2E config (chromium)
├── models/
│   └── User.js                # Mongoose schema (auth + readingData)
├── shared/
│   └── stats.js               # Shared stats algorithm (server & client)
├── src/
│   ├── logger/index.js        # Winston logger setup
│   ├── csv/goodreads.js       # Goodreads CSV parsing & book normalization
│   └── routes/
│       ├── auth.js            # /api/auth/{register,login,google,status,logout}
│       └── data.js            # /api/upload, /api/user/data (GET/POST/DELETE)
├── tests/                     # Server tests (Jest + supertest)
├── e2e/                       # Playwright smoke suite
│   ├── smoke.spec.mjs         # E2E smoke tests
│   ├── start-test-server.mjs  # Boots server.js on in-memory MongoDB for E2E
│   └── fixtures/              # Synthetic Goodreads CSV fixture
├── docs/screenshots/          # README screenshots (synthetic demo data)
├── .github/
│   ├── workflows/ci.yml       # CI: server, client and e2e jobs
│   └── dependabot.yml         # Weekly grouped dependency updates
├── client/                    # React SPA (Vite)
│   ├── index.html             # Vite HTML entry
│   ├── vite.config.ts         # Vite config (build.outDir 'build', envPrefix)
│   ├── vitest.config.ts       # Vitest config (jsdom)
│   ├── eslint.config.js       # Client ESLint flat config (React + hooks)
│   ├── public/                # Favicons, logo (served from Vite build)
│   └── src/
│       ├── index.jsx          # React entry
│       ├── App.jsx            # Router + provider root
│       ├── firebase.js        # Firebase web config (import.meta.env)
│       ├── context/           # ReadingDataContext.jsx (global state + stats)
│       ├── components/        # Header, Sidebar, Footer, Auth, FileUpload…
│       ├── pages/             # Dashboard, YearlyProgress, RecentBooks…
│       ├── services/          # storageService.js (session + API persistence)
│       └── *.test.jsx         # Vitest component tests
├── uploads/                   # Legacy on-disk CSVs (gitignored; not written to)
└── logs/                      # Winston logs (gitignored)
```

---

## 📡 API Reference

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `POST` | `/api/auth/google` | — | Verify Firebase ID token, create/find user |
| `POST` | `/api/auth/register` | — | Create a local username/password account |
| `POST` | `/api/auth/login` | — | Local login |
| `POST` | `/api/auth/logout` | Session | Destroy the session and clear the cookie |
| `GET` | `/api/auth/status` | — | Current session user (or signed-out) |
| `POST` | `/api/upload` | — | Upload a Goodreads CSV, parse in memory, return stats |
| `GET` | `/api/user/data` | Session | Fetch the signed-in user's saved books + stats |
| `POST` | `/api/user/data` | Session | Save books + stats for the signed-in user |
| `DELETE` | `/api/user/data` | Session | Wipe the signed-in user's reading data |
| `GET` | `/healthz` | — | Health check `{ ok: true }` |

---

## 🚀 Local Development

### Prerequisites

- Node.js ≥ 22
- A [MongoDB Atlas](https://www.mongodb.com/atlas) cluster (free tier works)
- A [Firebase project](https://console.firebase.google.com) with Google Auth enabled

### Setup

```bash
# 1. Clone
git clone https://github.com/hexawulf/reading-habit-tracker.git
cd reading-habit-tracker

# 2. Install deps (no postinstall hook; client is installed explicitly)
npm ci --ignore-scripts
npm rebuild bcrypt
npm run install-client

# 3. Configure the server environment
cp .env.example .env
# Edit .env: MONGO_URI, SESSION_SECRET, the Firebase Admin values and the
# six FIREBASE_WEB_* values (see "Environment Variables" below). The client
# needs no env file: it reads its Firebase web config from /config.json.
```

### Run (two terminals)

```bash
# Terminal 1 — backend on :5093 (matches the Vite dev proxy default)
PORT=5093 npm run dev

# Terminal 2 — Vite dev server on :3000, proxies /api to :5093
cd client && npm run dev
```

Open **http://localhost:3000**.

The Vite dev server proxies `/api` to `VITE_API_PROXY` (default
`http://127.0.0.1:5093`). It refuses to start if the target uses port `5003`
(the live PM2 process on the production host) unless you set `ALLOW_PROD_PROXY=1`. Use that
flag only for a local API on a laptop, never in the live clone.

### Build for production

```bash
npm run build      # Vite builds client/build/
npm start          # serves the built SPA + API on PORT (default 5003)
```

---

## 🧰 Scripts

### Root (`package.json`)
| Script | Does |
|---|---|
| `npm run dev` | Start the API with nodemon (`NODE_ENV=development`) |
| `npm run build` | Build the client (`cd client && npm run build`) |
| `npm start` | Start the API server (`node server.js`) |
| `npm run lint` | ESLint over the server code |
| `npm run typecheck` | `tsc --checkJs` type gate over the server and `shared/` |
| `npm run audit:gate` | Fails on any high or critical `npm audit` advisory (root + client) |
| `npm test` | Server tests (Jest + supertest, in-memory MongoDB) |
| `npm run test:e2e` | Full Playwright E2E suite against a local in-memory server, then `e2e/assert-results.mjs` |
| `npm run test:e2e:live` | Read-only `@live` subset against `https://mybooks.piapps.dev` (prints a guest-only warning) |

### Client (`client/package.json`)
| Script | Does |
|---|---|
| `npm run dev` | Vite dev server on :3000 (proxies `/api` → `VITE_API_PROXY`, default :5093) |
| `npm run build` | Production build into `client/build` |
| `npm run preview` | Preview the production build |
| `npm run lint` | ESLint over `client/src` (React + hooks) |
| `npm test` | Component tests (Vitest + jsdom + Testing Library) |

---

## 🔐 Environment Variables

Copy `.env.example` to `.env` for the server. **Never commit `.env`.**

### Server (`.env`)
| Variable | Description |
|---|---|
| `PORT` | Server port (default `5003`) |
| `HOST` | Bind address (default `127.0.0.1`) |
| `NODE_ENV` | `development` or `production` |
| `MONGO_URI` | MongoDB Atlas connection string |
| `SESSION_SECRET` | Secret for `express-session` (required) |
| `CLIENT_URL` | Allowed CORS origin (e.g. `http://localhost:3000`) |
| `FIREBASE_PROJECT_ID` | Firebase project ID |
| `FIREBASE_CLIENT_EMAIL` | Firebase Admin service-account email |
| `FIREBASE_PRIVATE_KEY` | Firebase Admin private key (with `\n` escaping) |
| `FIREBASE_PRIVATE_KEY_ID` | Key ID from the service-account JSON |
| `FIREBASE_CLIENT_ID` | Firebase client ID |
| `FIREBASE_TYPE` | Always `service_account` |
| `FIREBASE_AUTH_URI` | Firebase auth URI |
| `FIREBASE_TOKEN_URI` | Firebase token URI |
| `FIREBASE_AUTH_PROVIDER_X509_CERT_URL` | Firebase cert URL |
| `FIREBASE_CLIENT_X509_CERT_URL` | Firebase client cert URL |

### Runtime Firebase web config (`FIREBASE_WEB_*`)
The client is built **without** any Firebase values, so one release build works
for every deployment. At start-up the browser fetches `GET /config.json`, which
the server fills from these variables in `.env`. They are the public web config
of your Firebase project (they identify the project; they are not secrets), but
keep them out of git like the rest of `.env`. If they are missing, the app still
runs: guest use and username sign-in work, and the Google button shows an error.
A build-time fallback (`REACT_APP_FIREBASE_*` in `client/.env`) is still read,
but `/config.json` wins for every key it provides.

| Variable |
|---|
| `FIREBASE_WEB_API_KEY` |
| `FIREBASE_WEB_AUTH_DOMAIN` |
| `FIREBASE_WEB_PROJECT_ID` |
| `FIREBASE_WEB_STORAGE_BUCKET` |
| `FIREBASE_WEB_MESSAGING_SENDER_ID` |
| `FIREBASE_WEB_APP_ID` |

---

## 🧪 Testing

```bash
npm test                 # server: Jest + supertest (API, auth, hardening, CSV,
                         #         release/E2E/version contracts)
cd client && npm test    # client: Vitest + jsdom + Testing Library
npm run test:e2e         # E2E: Playwright (Chromium) against the production
                         #      build on a local in-memory MongoDB
```

`npm run test:e2e` runs every spec, then `e2e/assert-results.mjs` reads the JSON
report (`playwright-report/e2e-results.json`) and fails the run on any skipped,
failed or flaky test, or when fewer tests passed than expected. A green E2E run
cannot come from skipped tests.

The suite covers guest upload and the to-read pile, the demo library, search,
filters and pace to goal, rejection of a non-Goodreads CSV, local sign-up, login,
logout and account data, a seeded 1.3.1 account that still signs in, axe WCAG 2.1
AA scans of every view in both themes, a 390 px layout check, keyboard use of the
header and the lazy-loading of the sign-in and chart code.

**Live checks.** `npm run test:e2e:live` runs only the tests tagged `@live`
against the live site. They are read-only: in live mode every non-GET browser
request is aborted and fails the test, and the API request context refuses
writes (self-test: `e2e/live-guard.spec.mjs`). Never point the full suite at a
live site.

## 🤖 CI

`.github/workflows/ci.yml` runs on every pull request and on pushes to `main`,
on Node 24 (GitHub Actions are SHA-pinned):

- **audit**: vulnerability gate, root + client, fails on high or critical
- **server**: `npm ci --ignore-scripts` → `npm rebuild bcrypt` → lint → type gate → `npm test`
- **client**: `npm ci` → lint → `npm test` → `npm run build`
- **e2e**: install + build (no Firebase env) → Chromium → `npm run test:e2e`
- **release-dry-run**: the release asset steps (tarball, SBOMs, `SHA256SUMS`) on every PR
- **prod-install-smoke**: unpacks the tarball, `npm ci --omit=dev`, boots the server in production mode

Dependabot (`.github/dependabot.yml`) opens weekly grouped minor/patch PRs for
the server, the client and the GitHub Actions.

---

## 📦 Releases and verification

A `v*` tag runs `.github/workflows/release.yml`. Every gate (audit, lint, type
gate, Jest, Vitest, build, the full E2E suite, tag = `package.json` version) runs
**before** anything is published. Each GitHub release has:

| Asset | What it is |
|---|---|
| `reading-habit-tracker-vX.Y.Z.tar.gz` | Server sources + the built client (no tests, no `node_modules`, no `.env`, no source maps) |
| `reading-habit-tracker-vX.Y.Z-sbom-root.cdx.json` | CycloneDX SBOM of the server dependencies |
| `reading-habit-tracker-vX.Y.Z-sbom-client.cdx.json` | CycloneDX SBOM of the client dependencies |
| `SHA256SUMS` | Checksums of the three files above |

All assets carry a GitHub build-provenance attestation. Verify before you deploy:

```bash
V=v1.4.0
gh release download "$V" --repo hexawulf/reading-habit-tracker --dir "rht-$V"
cd "rht-$V"
sha256sum -c SHA256SUMS
gh attestation verify "reading-habit-tracker-$V.tar.gz" --repo hexawulf/reading-habit-tracker
cd ..
```

Both checks must pass (`OK` for every file, and `Verification succeeded!`).

---

## 🚢 Deployment

Production runs under PM2 (app `mybooks`, see `ecosystem.config.js`) on
`127.0.0.1:5003`, with nginx terminating TLS in front. Deploy a verified release
tarball, not a working tree. Do not run `npm test` or the Vite dev server
against port `5003` (tests use a loopback in-memory MongoDB; Vite defaults to
`:5093` and refuses `:5003`).

```bash
# 1. Unpack the verified tarball into a new directory next to the current one
APP=/path/to/apps/mybooks              # the current deploy directory
NEW="$APP-$V"
mkdir "$NEW"
tar -xzf "rht-$V/reading-habit-tracker-$V.tar.gz" -C "$NEW"

# 2. Lean production install (the client is already built)
cd "$NEW"
npm ci --omit=dev --ignore-scripts
npm rebuild bcrypt
cp "$APP/.env" .env && chmod 600 .env     # same settings as the current release
mkdir -p logs

# 3. Switch, keeping the old directory for rollback
mv "$APP" "$APP-previous" && mv "$NEW" "$APP"
cd "$APP" && pm2 restart mybooks --update-env
```

Post-deploy check (on the host):

```bash
curl -sS -o /dev/null -w '%{http_code}\n' http://127.0.0.1:5003/healthz       # 200
curl -sS http://127.0.0.1:5003/config.json | head -c 80; echo                # Firebase web config
curl -sSI http://127.0.0.1:5003/ | grep -i '^cache-control'                  # no-cache
curl -sS -o /dev/null -w '%{http_code}\n' http://127.0.0.1:5003/assets/nope.js  # 404
```

Rollback: `mv "$APP" "$APP-$V-bad" && mv "$APP-previous" "$APP" && cd "$APP" && pm2 restart mybooks`.

---

## 🔒 Security Notes

- **Secrets** live in `.env` (gitignored); never commit it.
- **Uploads** are capped at 5 MB and 100 000 rows, CSV only, parsed in memory, never stored on disk.
- **Rate limits** per IP: sign-in routes 20 per 15 minutes, uploads 10 per 15 minutes.
- **Cross-site requests**: state-changing requests from a foreign `Origin` get a 403.
- **Sessions** are stored in MongoDB (14-day TTL); cookies are `httpOnly`,
  `sameSite`, and `secure` in production.
- **Passwords** are hashed with bcrypt (cost 12).
- **Headers**: helmet sets a Content-Security-Policy; `x-powered-by` is off.
- CI fails on high or critical `npm audit` advisories. The full list of controls and
  the latest audit are in [SECURITY.md](SECURITY.md).

---

## 🗺️ Roadmap

- [ ] 📖 Open Library API integration for cover art & metadata
- [ ] 📧 Weekly reading-summary emails
- [ ] 🏆 Reading challenges & badges
- [ ] 🔖 Manual book entry (without Goodreads)

---

## 📜 Version History

| Version | Date | Highlights |
|---|---|---|
| **1.4.0** | 2026-12 | Try-the-demo library; To-Read Pile, book search and filters, pace to goal; security audit fixes (sign-in rate limits, Origin check, fail-closed CORS, bcrypt 12); attested releases with SBOMs; React 19 + Express 5; first-load JS 281 → 97 kB gzip; WCAG 2.1 AA contrast and keyboard header; 23-test E2E suite with a live write guard |
| **1.3.1** | 2026-11 | Canonical teal UI (slate surfaces, teal actions, MB favicons); test/dev guards that keep tests off the live database; fail-fast `SESSION_SECRET`; explicit `install-client` instead of `postinstall`; real `robots.txt` + `sitemap.xml` |
| **1.3.0** | 2026-11 | Zero `npm audit` advisories (root + client); modular `server.js` (routers + CSV module); modular Firebase SDKs; React Router 7; SHA-pinned CI on Node 24 + Dependabot + `SECURITY.md`; Playwright E2E smoke suite |
| **1.2.1** | 2026-11 | Collapsed duplicate stats module to one shared source; removed unused Chart.js and axios; removed duplicate root icons |
| **1.2.0** | 2026-11 | Client moved from Create React App to Vite; client tests run on Vitest; Google Fonts allowed by the CSP; client security updates |
| **1.1.0** | 2026-11 | Security & quality release: in-memory uploads, real logout, hardened sessions and headers, accurate stats, CI |
| **1.0.0-secure** | 2025-07 | Initial tagged release |

---

## 🤝 Contributing

1. Fork the repo
2. Create a branch: `git checkout -b feature/my-feature`
3. Commit: `git commit -m 'feat: add my feature'`
4. Push: `git push origin feature/my-feature`
5. Open a Pull Request

---

## 📜 License

MIT — see [LICENSE](LICENSE) for details.

---

<div align="center">

Made with ☕ and 📚 by [0xWulf](https://github.com/hexawulf)

</div>
