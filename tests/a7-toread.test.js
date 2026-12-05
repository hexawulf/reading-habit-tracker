// A7 tests: the to-read pile (parser, upload response, save/get/delete,
// 1.3.1-shape migration) and the pace-to-goal projection.
const request = require('supertest');
const app = require('../server.js');
const User = require('../models/User');
const { parseGoodreadsFull, parseGoodreadsBuffer } = require('../src/csv/goodreads');
const { calculatePaceToGoal } = require('../shared/stats');

const CSV = [
  'Title,Author,My Rating,Number of Pages,Date Read,Exclusive Shelf',
  'Dune,Frank Herbert,5,412,2023/01/02,read',
  'Hyperion,Dan Simmons,4,482,2023/03/04,READ',
  'Neuromancer,William Gibson,0,271,,to-read',
  'The Hobbit,J.R.R. Tolkien,0,310,,Currently-Reading',
  'Ignored Shelf Book,Nobody,0,100,,read-later',
].join('\n');

async function registerAgent(username) {
  const agent = request.agent(app);
  const res = await agent.post('/api/auth/register')
    .set('X-Forwarded-For', '198.51.100.200')
    .send({ username, password: 'password123' });
  expect(res.status).toBe(200);
  return agent;
}

describe('A7 parser: to-read pile extraction', () => {
  test('parseGoodreadsFull splits read rows from to-read/currently-reading, case-insensitive', async () => {
    const { books, toRead } = await parseGoodreadsFull(Buffer.from(CSV));
    expect(books.map((b) => b.title)).toEqual(['Dune', 'Hyperion']);
    expect(toRead).toEqual([
      { title: 'Neuromancer', author: 'William Gibson', pages: 271, shelf: 'to-read' },
      { title: 'The Hobbit', author: 'J.R.R. Tolkien', pages: 310, shelf: 'currently-reading' },
    ]);
  });

  test('unknown shelves are dropped, not stored', async () => {
    const { books, toRead } = await parseGoodreadsFull(Buffer.from(CSV));
    expect(books.some((b) => b.title.includes('Ignored'))).toBe(false);
    expect(toRead.some((t) => t.title.includes('Ignored'))).toBe(false);
  });

  test('edge data: number/date-like titles, padded shelves, quoted commas, hostile columns', async () => {
    const csv = [
      'Title,Author,My Rating,Number of Pages,Date Read,Exclusive Shelf,__proto__,constructor',
      '1984,George Orwell,5,328,2020/05/01,read,x,y',
      '2001/01/01,Date Title,3,abc,not-a-date,read,x,y',
      '"Guns, Germs, and Steel","Diamond, Jared",0,,, to-read ,{"a":1},y',
      ',,0,-5,,CURRENTLY-READING,x,y',
      'No Shelf Book,Someone,4,200,2021/01/01,,x,y',
    ].join('\n');
    const { books, toRead } = await parseGoodreadsFull(Buffer.from(csv));
    expect(books).toHaveLength(2);
    expect(books[0]).toMatchObject({ title: '1984', author: 'George Orwell', pages: 328 });
    expect(books[1]).toMatchObject({ title: '2001/01/01', myRating: 3, pages: 0, dateRead: null });
    expect(toRead).toEqual([
      { title: 'Guns, Germs, and Steel', author: 'Diamond, Jared', pages: 0, shelf: 'to-read' },
      { title: '(Untitled)', author: 'Unknown', pages: 0, shelf: 'currently-reading' }, // negative clamped
    ]);
    for (const item of [...books, ...toRead]) {
      expect(Object.keys(item).sort()).not.toContain('__proto__');
      expect(Object.getPrototypeOf(item)).toBe(Object.prototype);
    }
  });

  test('a CSV without an Exclusive Shelf column is rejected (A8 header check)', async () => {
    await expect(parseGoodreadsFull(Buffer.from('Title,Author\nA,B\n')))
      .rejects.toThrow('Not a Goodreads export: missing column(s) Exclusive Shelf');
  });

  test('parseGoodreadsBuffer (pre-1.4.0 API) still returns only the read shelf', async () => {
    const books = await parseGoodreadsBuffer(Buffer.from(CSV));
    expect(books.map((b) => b.title)).toEqual(['Dune', 'Hyperion']);
  });
});

describe('A7 upload route returns and persists the to-read pile', () => {
  test('guest upload response includes toRead and persists nothing', async () => {
    const res = await request(app)
      .post('/api/upload')
      .attach('file', Buffer.from(CSV), { filename: 'export.csv', contentType: 'text/csv' });
    expect(res.status).toBe(200);
    expect(res.body.data.books).toHaveLength(2);
    expect(res.body.data.toRead).toHaveLength(2);
    expect(await User.countDocuments()).toBe(0);
  });

  test('signed-in upload stores toRead on the user', async () => {
    const agent = await registerAgent('pileuser');
    const res = await agent
      .post('/api/upload')
      .attach('file', Buffer.from(CSV), { filename: 'export.csv', contentType: 'text/csv' });
    expect(res.status).toBe(200);
    const user = await User.findOne({ username: 'pileuser' });
    expect(user.readingData.toRead).toHaveLength(2);
    expect(user.readingData.books).toHaveLength(2);
  });
});

describe('A7 /api/user/data toRead CRUD + 1.3.1 migration', () => {
  test('GET on a 1.3.1-shaped document (no toRead) returns toRead: [] and keeps books', async () => {
    const agent = await registerAgent('legacyuser');
    // Overwrite with a 1.3.1-shaped readingData: no toRead key at all.
    await User.updateOne(
      { username: 'legacyuser' },
      { $set: { readingData: { books: [{ title: 'Old Book', author: 'A', myRating: 4, pages: 100, dateRead: '2020-01-01' }], stats: { totalBooks: 1 }, goals: { yearly: 52, monthly: 4 } } } }
    );
    await User.updateOne({ username: 'legacyuser' }, { $unset: { 'readingData.toRead': '' } });
    const res = await agent.get('/api/user/data');
    expect(res.status).toBe(200);
    expect(res.body.toRead).toEqual([]);
    expect(res.body.readingData).toEqual([{ title: 'Old Book', author: 'A', myRating: 4, pages: 100, dateRead: '2020-01-01' }]);
    expect(res.body.stats).toEqual({ totalBooks: 1 });
  });

  test('POST saves toRead (validated), GET returns it, DELETE clears it', async () => {
    const agent = await registerAgent('cruduser');
    const pile = [{ title: 'Neuromancer', author: 'William Gibson', pages: 271, shelf: 'to-read' }];
    const post = await agent.post('/api/user/data').send({ toRead: pile });
    expect(post.status).toBe(200);
    const got = await agent.get('/api/user/data');
    expect(got.body.toRead).toEqual(pile);

    const bad = await agent.post('/api/user/data').send({ toRead: [{ title: 'x', shelf: 'evil-shelf' }] });
    expect(bad.status).toBe(400);
    const badProto = await agent.post('/api/user/data').send({ toRead: [JSON.parse('{"title":"x","__proto__":{"a":1}}')] });
    expect(badProto.status).toBe(400);

    const del = await agent.delete('/api/user/data');
    expect(del.status).toBe(200);
    const after = await agent.get('/api/user/data');
    expect(after.body.toRead).toEqual([]);
  });
});

describe('A7 calculatePaceToGoal (shared/stats.js)', () => {
  const books = (n, year) => Array.from({ length: n }, (_, i) => ({ title: `B${i}`, dateRead: `${year}-01-01` }));

  test('mid-year projection: on track when pace exceeds the goal', () => {
    // 2026-07-02 is day 183 of 365; 30 books read -> projected ~59.8 vs target 52.
    const pace = calculatePaceToGoal(books(30, 2026), { yearly: 52 }, new Date(2026, 6, 2));
    expect(pace.booksThisYear).toBe(30);
    expect(pace.projected).toBeCloseTo(59.8, 1);
    expect(pace.onTrack).toBe(true);
    expect(pace.remaining).toBe(22);
    expect(pace.perDayNeeded).toBeCloseTo(22 / 183, 2);
  });

  test('behind: projection below target -> onTrack false', () => {
    const pace = calculatePaceToGoal(books(10, 2026), { yearly: 52 }, new Date(2026, 6, 2));
    expect(pace.onTrack).toBe(false);
    expect(pace.projected).toBeCloseTo(19.9, 1);
  });

  test('books from other years do not count; day 1 edge', () => {
    const pace = calculatePaceToGoal([...books(5, 2025), ...books(1, 2026)], { yearly: 52 }, new Date(2026, 0, 1));
    expect(pace.booksThisYear).toBe(1);
    expect(pace.daysElapsed).toBe(1);
    expect(pace.projected).toBe(365);
  });

  test('invalid dates are ignored, non-array input is safe', () => {
    const pace = calculatePaceToGoal([{ title: 'x', dateRead: 'not-a-date' }], null, new Date(2026, 6, 2));
    expect(pace.booksThisYear).toBe(0);
    expect(pace.target).toBe(52);
    expect(calculatePaceToGoal(null, null, new Date(2026, 6, 2)).booksThisYear).toBe(0);
  });
});
