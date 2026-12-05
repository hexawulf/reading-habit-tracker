// A8: a CSV that is not a Goodreads export must be rejected with a clear
// error, not accepted as an empty library (before 1.4.0 the upload returned
// 200 with zero books and the user saw an empty dashboard).
const request = require('supertest');
const app = require('../server.js');
const { parseGoodreadsFull } = require('../src/csv/goodreads');

describe('A8 Goodreads header check (parser)', () => {
  test('missing required columns are named in the error', async () => {
    await expect(parseGoodreadsFull(Buffer.from('not,a,goodreads\n1,2,3\n')))
      .rejects.toThrow('Not a Goodreads export: missing column(s) Title, Exclusive Shelf');
  });

  test('an empty file is rejected', async () => {
    await expect(parseGoodreadsFull(Buffer.from(''))).rejects.toThrow('Not a Goodreads export: the file is empty');
  });

  test('a header-only Goodreads file is a valid, empty library', async () => {
    const { books, toRead } = await parseGoodreadsFull(Buffer.from('Title,Author,Exclusive Shelf\n'));
    expect(books).toEqual([]);
    expect(toRead).toEqual([]);
  });

  test('column order and extra columns do not matter', async () => {
    const { books } = await parseGoodreadsFull(Buffer.from('Exclusive Shelf,Extra,Title\nread,x,Dune\n'));
    expect(books.map((b) => b.title)).toEqual(['Dune']);
  });
});

describe('A8 Goodreads header check (upload route)', () => {
  test('POST /api/upload answers 400 with the header message', async () => {
    const res = await request(app)
      .post('/api/upload')
      .attach('file', Buffer.from('not,a,goodreads\n1,2,3\n'), { filename: 'bad.csv', contentType: 'text/csv' });
    expect(res.status).toBe(400);
    expect(res.body.error).toBe('Not a Goodreads export: missing column(s) Title, Exclusive Shelf');
  });
});
