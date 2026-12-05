// A3: the server serves the runtime Firebase WEB config at /config.json from
// the FIREBASE_WEB_* environment variables (public by design — it ships in
// every browser), so a CI-built release deploys without rebuilding the
// client. Only set variables are returned; an empty object makes the client
// fall back to its build-time config.
const request = require('supertest');
const app = require('../server.js');

describe('GET /config.json (runtime Firebase web config)', () => {
  const KEYS = [
    ['FIREBASE_WEB_API_KEY', 'apiKey'],
    ['FIREBASE_WEB_AUTH_DOMAIN', 'authDomain'],
    ['FIREBASE_WEB_PROJECT_ID', 'projectId'],
    ['FIREBASE_WEB_STORAGE_BUCKET', 'storageBucket'],
    ['FIREBASE_WEB_MESSAGING_SENDER_ID', 'messagingSenderId'],
    ['FIREBASE_WEB_APP_ID', 'appId'],
  ];

  afterEach(() => {
    for (const [env] of KEYS) delete process.env[env];
  });

  test('returns only the FIREBASE_WEB_* variables that are set, mapped to web-config keys', async () => {
    process.env.FIREBASE_WEB_API_KEY = 'FAKE-test-apikey';
    process.env.FIREBASE_WEB_PROJECT_ID = 'FAKE-test-project';
    const res = await request(app).get('/config.json');
    expect(res.status).toBe(200);
    expect(res.headers['cache-control']).toMatch(/no-cache/);
    expect(res.body).toEqual({ apiKey: 'FAKE-test-apikey', projectId: 'FAKE-test-project' });
  });

  test('returns an empty object when no FIREBASE_WEB_* is set (client falls back to build-time config)', async () => {
    const res = await request(app).get('/config.json');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({});
  });

  test('never echoes the admin service-account variables', async () => {
    process.env.FIREBASE_PRIVATE_KEY = 'FAKE-admin-private-key';
    process.env.FIREBASE_CLIENT_EMAIL = 'FAKE-admin@example.com';
    const res = await request(app).get('/config.json');
    expect(JSON.stringify(res.body)).not.toMatch(/FAKE-admin/);
    delete process.env.FIREBASE_PRIVATE_KEY;
    delete process.env.FIREBASE_CLIENT_EMAIL;
  });
});
