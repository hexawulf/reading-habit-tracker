// A2 security-hardening regression tests (audit 2026-12-05). Each test pins a
// fix from docs/security/SECURITY_AUDIT_2026-12-05.md. Written failing-first
// against integration/s-plus-1.4.0 (see evidence/a2-fail-1.log), passing after
// the sec/a2-hardening fixes (evidence/a2-jest.log).
const request = require('supertest');

// Mock the Firebase Admin SDKs: the google route must call verifyIdToken with
// checkRevoked=true and must never reach the real project.
const mockVerifyIdToken = jest.fn();
jest.mock('firebase-admin/app', () => ({
  getApps: () => [{ name: 'mock' }],
  initializeApp: jest.fn(),
  cert: jest.fn((x) => x),
}));
jest.mock('firebase-admin/auth', () => ({
  getAuth: () => ({ verifyIdToken: mockVerifyIdToken }),
}));

const app = require('../server.js');
const User = require('../models/User');
const { corsOrigin } = require('../src/cors-origin');

let ipCounter = 0;
// trust proxy is 1, so X-Forwarded-For sets req.ip: each test gets its own
// rate-limit bucket unless it deliberately shares one.
const nextIp = () => `198.51.100.${Math.floor(ipCounter / 250)}.${(ipCounter++) % 250 + 1}`;

async function registerAgent(username, password = 'password123') {
  const agent = request.agent(app);
  const res = await agent.post('/api/auth/register')
    .set('X-Forwarded-For', nextIp())
    .send({ username, password });
  expect(res.status).toBe(200);
  return agent;
}

describe('A2-1: rate limiting on auth endpoints (brute force)', () => {
  test('login is rate limited per IP (429 after the cap)', async () => {
    let last;
    for (let i = 0; i < 25; i++) {
      last = await request(app)
        .post('/api/auth/login')
        .set('X-Forwarded-For', '198.51.100.66')
        .send({ username: 'nosuchuser', password: 'wrong-password' });
    }
    expect(last.status).toBe(429);
  });

  test('register is rate limited per IP', async () => {
    let last;
    for (let i = 0; i < 25; i++) {
      last = await request(app)
        .post('/api/auth/register')
        .set('X-Forwarded-For', '198.51.100.67')
        .send({ username: `ratelimit${i}`, password: 'password123' });
    }
    expect(last.status).toBe(429);
  });
});

describe('A2-2: CORS fails closed', () => {
  test('production without CLIENT_URL disables CORS entirely', () => {
    expect(corsOrigin({ clientUrl: undefined, nodeEnv: 'production' })).toBe(false);
  });
  test('CLIENT_URL is honoured and a foreign origin is not echoed', async () => {
    const res = await request(app)
      .get('/api/auth/status')
      .set('Origin', 'https://evil.example');
    expect(res.headers['access-control-allow-origin']).not.toBe('https://evil.example');
  });
  test('dev/test keeps the localhost origin', () => {
    expect(corsOrigin({ clientUrl: undefined, nodeEnv: 'test' })).toBe('http://localhost:3000');
    expect(corsOrigin({ clientUrl: 'https://mybooks.piapps.dev', nodeEnv: 'production' }))
      .toBe('https://mybooks.piapps.dev');
  });
});

describe('A2-3: CSRF origin check on state-changing routes', () => {
  test('a cross-site POST with a foreign Origin is rejected with 403', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .set('Origin', 'https://evil.example')
      .set('X-Forwarded-For', nextIp())
      .send({ username: 'x', password: 'y' });
    expect(res.status).toBe(403);
  });
  test('a same-origin POST is allowed', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .set('Origin', 'http://localhost')
      .set('X-Forwarded-For', nextIp())
      .send({ username: 'abc', password: 'y' });
    expect(res.status).toBe(401); // reached the handler, not blocked by CSRF
  });
  test('requests without an Origin header (curl, same-origin nav) are allowed', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .set('X-Forwarded-For', nextIp())
      .send({ username: 'abc', password: 'y' });
    expect(res.status).toBe(401);
  });
});

describe('A2-4: Firebase ID token checked for revocation', () => {
  test('verifyIdToken is called with checkRevoked=true', async () => {
    mockVerifyIdToken.mockResolvedValue({ uid: 'g-uid-1', email: 'g@example.com', name: 'G User' });
    const res = await request(app).post('/api/auth/google')
      .set('X-Forwarded-For', nextIp())
      .send({ token: 'fake-token' });
    expect(res.status).toBe(200);
    expect(mockVerifyIdToken).toHaveBeenCalledWith('fake-token', true);
  });
});

describe('A2-5: 500 responses do not leak internal error messages', () => {
  test('a 500 from the global error handler does not leak err.message', () => {
    const { errorHandler } = require('../server.js');
    const res = {
      statusCode: null,
      body: null,
      status(code) { this.statusCode = code; return this; },
      json(payload) { this.body = payload; return this; },
    };
    errorHandler(new Error('secret atlas detail: mongodb://internal'), { headers: {}, method: 'POST', originalUrl: '/x', ip: '127.0.0.1' }, res, () => {});
    expect(res.statusCode).toBe(500);
    expect(res.body.error).not.toMatch(/secret atlas detail/);
    expect(res.body.error).toMatch(/Unexpected server error/);
  });
  test('a 4xx keeps its (client-safe) message', () => {
    const { errorHandler } = require('../server.js');
    const res = {
      statusCode: null,
      body: null,
      status(code) { this.statusCode = code; return this; },
      json(payload) { this.body = payload; return this; },
    };
    const err = new Error('Only CSV files are allowed');
    err.status = 400;
    errorHandler(err, { headers: {}, method: 'POST', originalUrl: '/x', ip: '127.0.0.1' }, res, () => {});
    expect(res.statusCode).toBe(400);
    expect(res.body.error).toBe('Only CSV files are allowed');
  });
});

describe('A2-6: prototype-pollution keys rejected in saved payloads', () => {
  test('a book with __proto__/constructor keys is rejected with 400', async () => {
    const agent = await registerAgent('protouser');
    const evil = JSON.parse('{"title":"x","__proto__":{"admin":true},"constructor":{"prototype":{}}}');
    const res = await agent.post('/api/user/data').send({ readingData: [evil], stats: {} });
    expect(res.status).toBe(400);
    expect(await User.findOne({ username: 'protouser' }).then((u) => u.readingData.books)).toHaveLength(0);
  });
  test('stats must be a plain object, not an array or scalar', async () => {
    const agent = await registerAgent('statsuser');
    const res = await agent.post('/api/user/data').send({ stats: ['not', 'an', 'object'] });
    expect(res.status).toBe(400);
  });
  test('a CSV with __proto__/constructor column names does not pollute Object.prototype', async () => {
    const csv = [
      '__proto__,constructor,Title,Author,My Rating,Number of Pages,Date Read,Exclusive Shelf',
      '{"polluted":true},x,Dune,Frank Herbert,5,412,2023/01/02,read',
    ].join('\n');
    const res = await request(app)
      .post('/api/upload')
      .attach('file', Buffer.from(csv), { filename: 'evil.csv', contentType: 'text/csv' });
    expect(res.status).toBe(200);
    expect({}.polluted).toBeUndefined();
    // csv-parser drops the hostile row entirely (no own keys); nothing flows
    // into a book object, and a normal CSV still parses (covered in
    // security-hotfix.test.js).
    expect(Array.isArray(res.body.data.books)).toBe(true);
  });
});

describe('A2-7: upload row cap (DoS via huge CSV)', () => {
  test('a CSV with more rows than MAX_CSV_ROWS is rejected', async () => {
    process.env.MAX_CSV_ROWS = '5';
    const rows = ['Title,Author,My Rating,Number of Pages,Date Read,Exclusive Shelf'];
    for (let i = 0; i < 10; i++) rows.push(`Book ${i},A,3,100,2023/01/0${(i % 9) + 1},read`);
    const res = await request(app)
      .post('/api/upload')
      .attach('file', Buffer.from(rows.join('\n')), { filename: 'big.csv', contentType: 'text/csv' });
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/too many rows/i);
    delete process.env.MAX_CSV_ROWS;
  });
});

describe('A2-8: bcrypt cost factor is 12', () => {
  test('stored hashes use cost 12', async () => {
    await request(app).post('/api/auth/register').set('X-Forwarded-For', nextIp()).send({ username: 'costuser', password: 'password123' });
    const user = await User.findOne({ username: 'costuser' });
    expect(user.password.startsWith('$2b$12$')).toBe(true);
  });
});

describe('A2-9: login does not enumerate users', () => {
  test('unknown user and wrong password give the same 401 body', async () => {
    await registerAgent('enumuser');
    const noUser = await request(app).post('/api/auth/login').set('X-Forwarded-For', nextIp()).send({ username: 'ghost', password: 'password123' });
    const wrongPw = await request(app).post('/api/auth/login').set('X-Forwarded-For', nextIp()).send({ username: 'enumuser', password: 'wrong-pass-9' });
    expect(noUser.status).toBe(401);
    expect(wrongPw.status).toBe(401);
    expect(noUser.body).toEqual(wrongPw.body);
  });
  test('operator-injection payloads in the body are rejected, not queried', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .set('X-Forwarded-For', nextIp())
      .send({ username: { $gt: '' }, password: { $gt: '' } });
    expect(res.status).toBe(400);
  });
});
