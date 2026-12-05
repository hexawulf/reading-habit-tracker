// src/middleware/originCheck.js
//
// CSRF origin check (A2-3, audit 2026-12-05). SameSite=lax cookies already
// stop cross-site POSTs in modern browsers, but they do not stop a same-site
// subdomain or a compromised sibling page from POSTing with the cookie. For
// every state-changing method, a present Origin header must be same-origin
// (or the configured CLIENT_URL); otherwise the request is rejected with 403
// before it reaches any handler. Requests without an Origin header (curl,
// server-to-server, same-origin navigations) are allowed.
//
// author: 0xWulf
// description: reject cross-origin state-changing requests
// date modified: 2026-12-05

/**
 * @param {string} origin the Origin header value
 * @param {{ headers: { host?: string } }} req the express request
 * @returns {boolean} true when the origin may perform state-changing requests
 */
function isAllowedOrigin(origin, req) {
  let parsed;
  try {
    parsed = new URL(origin);
  } catch {
    return false;
  }
  const host = req.headers.host || '';
  if (parsed.host === host) return true;
  // Local development and tests: any loopback origin against a loopback host.
  const loopback = (h) => /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(h);
  if (loopback(parsed.host) && loopback(host)) return true;
  const clientUrl = process.env.CLIENT_URL;
  if (clientUrl && origin === clientUrl) return true;
  return false;
}

const STATE_CHANGING = new Set(['POST', 'PUT', 'DELETE', 'PATCH']);

/** Express middleware: 403 on cross-origin state-changing requests. */
function originCheck(req, res, next) {
  if (STATE_CHANGING.has(req.method)) {
    const origin = req.headers.origin;
    if (origin && !isAllowedOrigin(origin, req)) {
      return res.status(403).json({ error: 'Cross-origin request blocked' });
    }
  }
  next();
}

module.exports = { originCheck, isAllowedOrigin };
