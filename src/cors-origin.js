// src/cors-origin.js
//
// CORS origin policy (A2-2, audit 2026-12-05). The old code defaulted to
// http://localhost:3000 even in production, and the live site echoed that
// value. Now: an explicit CLIENT_URL always wins; in production without
// CLIENT_URL CORS is disabled entirely (fail closed — same-origin requests
// need no CORS headers); outside production the Vite dev origin is kept.
//
// author: 0xWulf
// description: fail-closed CORS origin resolution
// date modified: 2026-12-05

/**
 * Resolve the CORS origin for the `cors` middleware.
 * @param {{ clientUrl?: string, nodeEnv?: string }} [opts] override for tests
 * @returns {string | boolean} origin string, or false to disable CORS
 */
function corsOrigin(opts = {}) {
  const clientUrl = opts.clientUrl ?? process.env.CLIENT_URL;
  const nodeEnv = opts.nodeEnv ?? process.env.NODE_ENV;
  if (clientUrl) return clientUrl;
  if (nodeEnv === 'production') return false;
  return 'http://localhost:3000';
}

module.exports = { corsOrigin };
