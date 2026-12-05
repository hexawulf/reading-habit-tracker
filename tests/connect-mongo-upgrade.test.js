// Upgrade contract for connect-mongo 5 -> 6 (A4): sessions written by v5 must
// still load under v6, and the store API the app relies on (collectionP, get,
// set, touch, destroy) must exist. The session document shape is unchanged:
// { _id, session: <serialized JSON string>, expires: Date }.
const mongoose = require('mongoose');

describe('connect-mongo 6 upgrade contract', () => {
  test('a session document written in the v5 shape loads via store.get', async () => {
    // tests/setup.js already connected this worker's mongoose client.
    const app = require('../server.js');
    const store = app.sessionStore;

    // v5 wrote the session payload as a JSON string in `session`.
    const sessionId = 'v5-compat-session-id';
    const payload = {
      cookie: { originalMaxAge: 604800000, expires: new Date(Date.now() + 604800000).toISOString(), httpOnly: true, path: '/' },
      userId: new mongoose.Types.ObjectId().toString(),
      username: 'v5user',
    };
    const collection = await store.collectionP;
    await collection.insertOne({
      _id: sessionId,
      session: JSON.stringify(payload),
      expires: new Date(Date.now() + 604800000),
    });

    const loaded = await new Promise((resolve, reject) => {
      store.get(sessionId, (err, session) => (err ? reject(err) : resolve(session)));
    });
    expect(loaded).toBeTruthy();
    expect(loaded.username).toBe('v5user');
    expect(loaded.userId).toBe(payload.userId);

    // touch + destroy keep working on the v5-shaped document.
    await new Promise((resolve, reject) => {
      store.touch(sessionId, JSON.stringify(payload), (err) => (err ? reject(err) : resolve()));
    });
    await new Promise((resolve, reject) => {
      store.destroy(sessionId, (err) => (err ? reject(err) : resolve()));
    });
    const gone = await new Promise((resolve, reject) => {
      store.get(sessionId, (err, session) => (err ? reject(err) : resolve(session)));
    });
    expect(gone).toBeNull();
  });
});
