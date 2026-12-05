// prod-install-smoke.mjs — lean production install proof (A3).
//
// Unpacks a release tarball into a temp dir, installs with
// `npm ci --omit=dev --ignore-scripts` (+ `npm rebuild bcrypt`), boots
// server.js with NODE_ENV=production against a loopback MongoDB, and asserts:
//   GET /              -> 200 HTML shell
//   GET /healthz       -> 200 JSON
//   GET /config.json   -> 200 JSON object
//   GET /api/auth/status -> 401 JSON (no session)
//   GET /assets/<missing> -> 404 JSON (not the SPA shell)
// Then it kills the server by PID. Usage:
//   node scripts/prod-install-smoke.mjs <tarball> <mongoUri> [port]
// The mongo URI must be loopback (the same guard as the test suite).
import { spawnSync, spawn } from 'node:child_process';
import { generateKeyPairSync } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

async function main() {
  const [tarball, mongoUri, portArg] = process.argv.slice(2);
  const port = portArg || '5094';
  if (!tarball || !mongoUri) {
    console.error('usage: node scripts/prod-install-smoke.mjs <tarball> <loopback-mongo-uri> [port]');
    process.exit(2);
  }
  // Loopback guard, same policy as src/safety.js (never point this at Atlas).
  const hosts = String(mongoUri).match(/^mongodb:\/\/(?:[^@/?#]*@)?([^/?#]+)/i)?.[1]
    ?.split(',').map((h) => h.replace(/^\[|\]$/g, '').split(':')[0].toLowerCase()) || [];
  if (!/^mongodb:\/\//i.test(mongoUri) || hosts.some((h) => !['127.0.0.1', 'localhost', '::1'].includes(h))) {
    console.error('refusing: MONGO_URI must be a loopback mongodb:// URI');
    process.exit(2);
  }

  const work = mkdtempSync(join(tmpdir(), 'mybooks-smoke-'));
  let failed = false;
  const fail = (msg) => { console.error('SMOKE FAIL: ' + msg); failed = true; };

  try {
    console.log('unpacking', tarball, '->', work);
    const untar = spawnSync('tar', ['-xzf', tarball, '-C', work], { encoding: 'utf8' });
    if (untar.status !== 0) { fail('tar failed: ' + untar.stderr); throw new Error('tar'); }

    console.log('npm ci --omit=dev --ignore-scripts');
    const ci = spawnSync('npm', ['ci', '--omit=dev', '--ignore-scripts', '--no-audit', '--no-fund'], { cwd: work, encoding: 'utf8' });
    if (ci.status !== 0) { fail('npm ci --omit=dev failed: ' + (ci.stderr || '').slice(-500)); throw new Error('ci'); }
    const rb = spawnSync('npm', ['rebuild', 'bcrypt'], { cwd: work, encoding: 'utf8' });
    if (rb.status !== 0) { fail('npm rebuild bcrypt failed: ' + (rb.stderr || '').slice(-500)); throw new Error('rebuild'); }

    // Throwaway service-account shape so firebase-admin's cert() parses. No
    // real project is ever contacted: the smoke only boots and issues GETs,
    // verifyIdToken is never called, and the key is generated per run.
    const { privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
    const env = {
      ...process.env,
      NODE_ENV: 'production',
      SESSION_SECRET: 'smoke-throwaway-secret-not-real',
      MONGO_URI: mongoUri,
      PORT: port,
      HOST: '127.0.0.1',
      FIREBASE_TYPE: 'service_account',
      FIREBASE_PROJECT_ID: 'smoke-fake-project',
      FIREBASE_PRIVATE_KEY_ID: 'smoke-fake-key-id',
      FIREBASE_PRIVATE_KEY: privateKey.export({ type: 'pkcs8', format: 'pem' }),
      FIREBASE_CLIENT_EMAIL: 'smoke-fake@smoke-fake-project.iam.gserviceaccount.com',
      FIREBASE_CLIENT_ID: '1000000000000000000000',
    };
    console.log('starting server.js on 127.0.0.1:' + port);
    const spawnOpts = /** @type {import('node:child_process').SpawnOptions} */ ({
      cwd: work,
      env,
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    const server = /** @type {import('node:child_process').ChildProcess} */ (spawn('node', ['server.js'], spawnOpts));
    let serverOut = '';
    server.stdout?.on('data', (d) => { serverOut += d; });
    server.stderr?.on('data', (d) => { serverOut += d; });

    // Wait for the health endpoint (up to 30 s).
    const base = `http://127.0.0.1:${port}`;
    let up = false;
    for (let i = 0; i < 60; i++) {
      try {
        const res = await fetch(base + '/healthz');
        if (res.ok) { up = true; break; }
      } catch { /* not up yet */ }
      await new Promise((r) => setTimeout(r, 500));
    }
    if (!up) { fail('server did not come up; output:\n' + serverOut); throw new Error('boot'); }

    const get = async (path) => {
      const res = await fetch(base + path);
      const text = await res.text();
      return { status: res.status, text, headers: res.headers };
    };

    const home = await get('/');
    if (home.status !== 200 || !/<!doctype html|<!DOCTYPE html/i.test(home.text)) fail(`GET / -> ${home.status}, expected 200 HTML`);
    else console.log('GET / -> 200 HTML shell OK');

    const health = await get('/healthz');
    if (health.status !== 200 || !health.text.includes('"ok"')) fail(`GET /healthz -> ${health.status}`);
    else console.log('GET /healthz -> 200 OK');

    const config = await get('/config.json');
    if (config.status !== 200) fail(`GET /config.json -> ${config.status}`);
    else { try { JSON.parse(config.text); console.log('GET /config.json -> 200 JSON OK'); } catch { fail('GET /config.json not JSON'); } }

    const status = await get('/api/auth/status');
    if (status.status !== 401) fail(`GET /api/auth/status -> ${status.status}, expected 401`);
    else console.log('GET /api/auth/status -> 401 OK');

    const missing = await get('/assets/definitely-missing.js');
    if (missing.status !== 404) fail(`GET /assets/missing -> ${missing.status}, expected 404`);
    else console.log('GET /assets/definitely-missing.js -> 404 OK (not the SPA shell)');

    server.kill('SIGTERM');
    await new Promise((r) => { server.on('exit', r); setTimeout(r, 3000); });
  } catch (err) {
    if (err.message !== 'tar' && err.message !== 'ci' && err.message !== 'rebuild' && err.message !== 'boot') failed = true;
  } finally {
    rmSync(work, { recursive: true, force: true });
  }

  if (failed) { console.error('prod-install-smoke: FAIL'); process.exit(1); }
  console.log('prod-install-smoke: PASS');

}

main().catch((err) => { console.error(err); process.exit(1); });
