// e2e/start-test-server.mjs
//
// Boot the real Express server (server.js) for Playwright E2E runs, backed by
// an ephemeral in-memory MongoDB (mongodb-memory-server, already a dev dep).
// This exercises the genuine server.js boot path — session store, Helmet/CSP,
// rate limiting, static serving of client/build and the SPA fallback — without
// touching any real database, credentials, or user data.
//
// server.js reads MONGO_URI + SESSION_SECRET from the environment and binds to
// HOST:PORT. We set PORT=5093 (E2E) and never production values.
//
// author: 0xWulf
// description: in-memory-Mongo bootstrap for the E2E server
// date modified: 2026-12-05

import { MongoMemoryServer } from 'mongodb-memory-server';
import { createRequire } from 'node:module';
import { generateKeyPairSync } from 'node:crypto';
import { LEGACY_USER } from './legacy-user.mjs';

const require = createRequire(import.meta.url);
const { assertSafeTestMongoUri } = require('../src/safety');

const PORT = process.env.MYBOOKS_E2E_PORT || '5093';

// Build a syntactically valid but entirely fake Firebase service account so
// server.js initFirebase() (which calls cert(...)) succeeds during E2E. The
// smoke suite never verifies a Google ID token, so these credentials are never
// used to contact Google — they only let the boot sequence complete. The RSA
// key is generated fresh in memory on every run; nothing is persisted.
function setFakeFirebaseEnv() {
  const { privateKey } = generateKeyPairSync('rsa', {
    modulusLength: 2048,
    privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
    publicKeyEncoding: { type: 'spki', format: 'pem' },
  });
  process.env.FIREBASE_TYPE = 'service_account';
  process.env.FIREBASE_PROJECT_ID = 'mybooks-e2e-fake';
  process.env.FIREBASE_PRIVATE_KEY_ID = 'e2e-fake-key-id';
  // server.js replaces literal "\n" with real newlines; the PEM already has
  // real newlines, so pass it through unchanged.
  process.env.FIREBASE_PRIVATE_KEY = privateKey;
  process.env.FIREBASE_CLIENT_EMAIL = 'e2e@mybooks-e2e-fake.iam.gserviceaccount.com';
  process.env.FIREBASE_CLIENT_ID = '000000000000000000000';
  process.env.FIREBASE_AUTH_URI = 'https://accounts.google.com/o/oauth2/auth';
  process.env.FIREBASE_TOKEN_URI = 'https://oauth2.googleapis.com/token';
  process.env.FIREBASE_AUTH_PROVIDER_X509_CERT_URL = 'https://www.googleapis.com/oauth2/v1/certs';
  process.env.FIREBASE_CLIENT_X509_CERT_URL = 'https://www.googleapis.com/robot/v1/metadata/x509/e2e%40mybooks-e2e-fake.iam.gserviceaccount.com';
}

// A8 upgrade test: one account exactly as v1.3.1 stored it — a bcrypt cost-10
// hash (1.4.0 hashes new passwords at cost 12) and readingData without the
// 1.4.0 `toRead` field. Inserted through the raw collection so no 1.4.0 schema
// default is applied. The in-memory database only exists for this E2E run.
async function seedLegacyUser() {
  const bcrypt = require('bcrypt');
  const User = require('../models/User');
  await User.collection.insertOne({
    username: LEGACY_USER.username,
    password: await bcrypt.hash(LEGACY_USER.password, 10),
    readingData: {
      books: [
        { title: 'Walden', author: 'Henry David Thoreau', myRating: 4, pages: 352, dateRead: new Date('2025-04-02T00:00:00Z') },
        { title: 'Dracula', author: 'Bram Stoker', myRating: 5, pages: 418, dateRead: new Date('2025-10-31T00:00:00Z') },
        { title: 'Ethan Frome', author: 'Edith Wharton', myRating: 3, pages: 195, dateRead: new Date('2024-01-20T00:00:00Z') },
      ],
      stats: { totalBooks: 3 },
      goals: { yearly: 30, monthly: 3 },
    },
    createdAt: new Date('2026-11-29T00:00:00Z'),
  });
}

async function main() {
  const mongod = await MongoMemoryServer.create();
  process.env.MONGO_URI = mongod.getUri();
  process.env.SESSION_SECRET = 'e2e-test-session-secret';
  process.env.PORT = PORT;
  process.env.HOST = '127.0.0.1';
  // NODE_ENV stays non-production so the secure-cookie flag does not require
  // HTTPS on the loopback test server.
  process.env.NODE_ENV = process.env.NODE_ENV === 'production' ? 'test' : (process.env.NODE_ENV || 'test');
  setFakeFirebaseEnv();
  assertSafeTestMongoUri(process.env.MONGO_URI);

  const server = require('../server.js');
  const httpServer = await server.start();
  await seedLegacyUser();

  const shutdown = async () => {
    try {
      await new Promise((resolve) => httpServer.close(resolve));
    } catch { /* ignore */ }
    try {
      await mongod.stop();
    } catch { /* ignore */ }
    process.exit(0);
  };

  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);

  console.log(`[e2e] test server listening on http://127.0.0.1:${PORT}`);
}

main().catch((err) => {
  console.error('[e2e] failed to start test server:', err);
  process.exit(1);
});
