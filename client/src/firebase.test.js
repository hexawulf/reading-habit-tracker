import { describe, test, expect, vi, beforeEach, afterEach } from 'vitest';

// A3: the Firebase web config is resolved at RUNTIME from /config.json first,
// with the build-time REACT_APP_FIREBASE_* env as fallback (so the existing
// deploy cannot break). We mock the Firebase SDK and fetch, then assert which
// config initializeApp received.
const initializeApp = vi.fn(() => ({ name: 'test-app' }));

vi.mock('@firebase/app', () => ({
  initializeApp: (config) => initializeApp(config),
  getApps: () => [],
  getApp: () => ({ name: 'test-app' }),
}));

vi.mock('@firebase/auth', () => ({
  getAuth: () => ({}),
}));

// Obvious fakes — never real Firebase values.
const FAKE_ENV = {
  REACT_APP_FIREBASE_API_KEY: 'FAKE-buildtime-apikey',
  REACT_APP_FIREBASE_AUTH_DOMAIN: 'buildtime.firebaseapp.com',
  REACT_APP_FIREBASE_PROJECT_ID: 'buildtime-project',
  REACT_APP_FIREBASE_STORAGE_BUCKET: 'buildtime.appspot.com',
  REACT_APP_FIREBASE_MESSAGING_SENDER_ID: '111111111111',
  REACT_APP_FIREBASE_APP_ID: '1:111111111111:web:buildtime',
};

// FAKE_ENV mapped to web-config keys (what initializeApp should receive).
const FAKE_ENV_CONFIG = {
  apiKey: FAKE_ENV.REACT_APP_FIREBASE_API_KEY,
  authDomain: FAKE_ENV.REACT_APP_FIREBASE_AUTH_DOMAIN,
  projectId: FAKE_ENV.REACT_APP_FIREBASE_PROJECT_ID,
  storageBucket: FAKE_ENV.REACT_APP_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: FAKE_ENV.REACT_APP_FIREBASE_MESSAGING_SENDER_ID,
  appId: FAKE_ENV.REACT_APP_FIREBASE_APP_ID,
};

const FAKE_RUNTIME = {
  apiKey: 'FAKE-runtime-apikey',
  authDomain: 'runtime.firebaseapp.com',
  projectId: 'runtime-project',
  storageBucket: 'runtime.appspot.com',
  messagingSenderId: '222222222222',
  appId: '1:222222222222:web:runtime',
};

describe('firebase.js config resolution (A3 runtime first, build-time fallback)', () => {
  beforeEach(() => {
    vi.resetModules();
    initializeApp.mockClear();
    Object.entries(FAKE_ENV).forEach(([k, v]) => vi.stubEnv(k, v));
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  test('runtime /config.json values win over build-time env', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ ...FAKE_RUNTIME }),
    }));
    const { firebaseReady } = await import('./firebase.js');
    await firebaseReady();
    expect(initializeApp).toHaveBeenCalledTimes(1);
    expect(initializeApp.mock.calls[0][0]).toEqual(FAKE_RUNTIME);
  });

  test('falls back to the build-time REACT_APP_FIREBASE_* env when the server has no runtime config', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({}), // server without FIREBASE_WEB_* set
    }));
    const { firebaseReady } = await import('./firebase.js');
    await firebaseReady();
    expect(initializeApp).toHaveBeenCalledTimes(1);
    expect(initializeApp.mock.calls[0][0]).toEqual(FAKE_ENV_CONFIG);
  });

  test('falls back to build-time env when the fetch fails', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
    const { firebaseReady } = await import('./firebase.js');
    await firebaseReady();
    expect(initializeApp.mock.calls[0][0]).toEqual(FAKE_ENV_CONFIG);
  });

  test('partial runtime config merges over the build-time values', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ apiKey: 'FAKE-runtime-apikey' }),
    }));
    const { firebaseReady } = await import('./firebase.js');
    await firebaseReady();
    expect(initializeApp.mock.calls[0][0]).toEqual({
      ...FAKE_ENV_CONFIG,
      apiKey: 'FAKE-runtime-apikey',
    });
  });

  test('firebaseReady resolves to the auth instance and is memoized', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => ({}) }));
    const { firebaseReady, getAuthInstance } = await import('./firebase.js');
    const a = await firebaseReady();
    const b = await firebaseReady();
    expect(a).toBe(b);
    expect(getAuthInstance()).toBe(a);
    expect(initializeApp).toHaveBeenCalledTimes(1);
  });
});
