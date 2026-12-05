# Security Policy

## Supported Versions

Security fixes go into the newest minor release only. Upgrade to 1.4.x to get
them.

| Version | Supported          |
| ------- | ------------------ |
| 1.4.x   | :white_check_mark: |
| < 1.4   | :x:                |

## Reporting a Vulnerability

Please report security issues **privately**. Do not open a public issue for an
undisclosed vulnerability.

- Preferred: GitHub private vulnerability reporting, the **Report a
  vulnerability** button on the
  [Security tab](https://github.com/hexawulf/reading-habit-tracker/security/advisories/new).
- Alternatively, email **dev@0xwulf.dev**.

Please include a description of the issue, affected version(s), and reproduction
steps. You will receive an acknowledgement, and fixes for confirmed issues are
released under a new patch version with the advisory published once a fix is
available.

## Security Audit

The latest audit is
[docs/security/SECURITY_AUDIT_2026-12-05.md](docs/security/SECURITY_AUDIT_2026-12-05.md)
(1.4.0). It has no open Critical or High findings; every finding lists its fix
and the test that proves it.

## Security Controls

- **Password storage:** bcrypt, cost factor 12. Hashes are never returned in an
  API response. A login for an unknown user runs a dummy bcrypt compare and gets
  the same 401 as a wrong password.
- **Rate limits (per IP):** register, login and Google sign-in share 20
  requests per 15 minutes; CSV uploads are limited to 10 per 15 minutes.
- **Session cookies:** `httpOnly`, `sameSite: 'lax'`, and `secure` in
  production. The session is regenerated on every login and registration and
  destroyed on logout. Sessions live in MongoDB with a 14-day TTL.
- **Cross-site requests:** an Origin check answers 403 to any state-changing
  request (POST, PUT, PATCH, DELETE) from a foreign origin. CORS fails closed:
  production without `CLIENT_URL` sends no CORS headers.
- **Google sign-in:** Firebase Admin verifies the ID token on the server,
  including revocation (`verifyIdToken(token, true)`), before a session is
  issued.
- **CSV upload:** parsed in memory only, never written to disk. 5 MB file cap,
  100 000-row cap, CSV files only. A file without the Goodreads columns is
  rejected with a 400.
- **Payload validation:** saved data is validated (up to 20 000 books and
  20 000 to-read items, typed fields, no `__proto__` or `constructor` keys); the
  JSON body limit is 2 MB. Server errors (5xx) never return internal messages.
- **HTTP hardening:** Helmet with a Content Security Policy (no inline scripts,
  no `unsafe-eval`), `x-powered-by` disabled.
- **Network posture:** `trust proxy = 1` (one reverse proxy in front) and the
  server binds to loopback only (`127.0.0.1:5003`); TLS is terminated by the
  reverse proxy.
- **Supply chain:** CI and the release workflow fail on any high or critical
  `npm audit` advisory (root and client). GitHub Actions are pinned by commit
  SHA, Dependabot proposes weekly updates, and every release ships CycloneDX
  SBOMs, `SHA256SUMS` and a GitHub build-provenance attestation (see
  [Verify a release](README.md#-releases-and-verification)).
