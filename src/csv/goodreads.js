// src/csv/goodreads.js
//
// Goodreads CSV parsing and book normalization helpers. Extracted verbatim from
// server.js (Tier-S modularization) so the parsing logic is independently
// testable and the route modules stay thin. Rows on the "read" shelf become
// books; since 1.4.0 the "to-read" / "currently-reading" rows form the pile.
//
// author: 0xWulf
// description: Goodreads export CSV -> normalized book array
// date modified: 2026-12-05

const dayjs = require('dayjs');
const customParse = require('dayjs/plugin/customParseFormat');
dayjs.extend(customParse);
const csvParser = require('csv-parser');
const { Readable } = require('stream');

// Parse a single Goodreads "Date Read" cell into a Date, or null when blank or
// unrecognised. Strict parsing against the formats Goodreads is known to emit.
const parseDate = (s) => {
  if (!s || !s.trim()) return null;
  const d = dayjs(s.trim(), ['YYYY/MM/DD', 'MM/DD/YYYY', 'DD/MM/YYYY', 'YYYY-MM-DD'], true);
  return d.isValid() ? d.toDate() : null;
};

// A2-7 (audit 2026-12-05): row cap so a 5 MB CSV of millions of tiny rows
// cannot exhaust memory/CPU. Overridable via MAX_CSV_ROWS for tests.
const MAX_ROWS = () => Number(process.env.MAX_CSV_ROWS || 100000);

// Parse a readable stream of Goodreads CSV into { books, toRead }.
// books = the "read" shelf, normalized to { title, author, myRating, pages, dateRead };
// toRead = the "to-read" and "currently-reading" shelves (A7), normalized to
// { title, author, pages, shelf }. Other shelves are dropped.
// Only the known Goodreads column names are read from each row, so hostile
// column names (__proto__, constructor, …) can never flow into a book object.
const PILE_SHELVES = new Set(['to-read', 'currently-reading']);

// A8: the columns a file must have to be a Goodreads export. Without them every
// row would be dropped and the user would see an empty library instead of an
// error. Author, rating, pages and dates stay optional (they have fallbacks).
const REQUIRED_COLUMNS = ['Title', 'Exclusive Shelf'];
const NOT_GOODREADS = 'Not a Goodreads export';

const parseGoodreadsStream = (stream) =>
  new Promise((res, rej) => {
    const books = [];
    const toRead = [];
    let rows = 0;
    let sawHeaders = false;
    let settled = false;
    const parser = csvParser();
    const fail = (err) => {
      if (settled) return;
      settled = true;
      parser.destroy();
      rej(err);
    };
    stream
      .on('error', (e) => fail(new Error('File read failed: ' + e.message)))
      .pipe(parser)
      .on('headers', (headers) => {
        sawHeaders = true;
        const names = new Set(headers.map((h) => String(h).trim()));
        const missing = REQUIRED_COLUMNS.filter((c) => !names.has(c));
        if (missing.length > 0) {
          fail(new Error(`${NOT_GOODREADS}: missing column(s) ${missing.join(', ')}`));
        }
      })
      .on('data', (row) => {
        if (settled) return;
        if (++rows > MAX_ROWS()) {
          return fail(new Error(`CSV has too many rows (max ${MAX_ROWS()})`));
        }
        const shelf = (row['Exclusive Shelf'] || '').trim().toLowerCase();
        const title = row['Title']?.trim() || '(Untitled)';
        const author = row['Author']?.trim() || 'Unknown';
        const pages = Math.max(0, parseInt(row['Number of Pages'] || '0', 10) || 0);
        if (shelf === 'read') {
          books.push({
            title,
            author,
            myRating: parseInt(row['My Rating'] || '0', 10) || 0,
            pages,
            dateRead: parseDate(row['Date Read'])
          });
        } else if (PILE_SHELVES.has(shelf)) {
          toRead.push({ title, author, pages, shelf });
        }
      })
      .on('error', (e) => fail(new Error('CSV parse failed: ' + e.message)))
      .on('end', () => {
        if (settled) return;
        if (!sawHeaders) return fail(new Error(`${NOT_GOODREADS}: the file is empty`));
        settled = true;
        res({ books, toRead });
      });
  });

// Full parse of an uploaded CSV held in memory (no file is ever written to disk).
const parseGoodreadsFull = (buffer) => parseGoodreadsStream(Readable.from(buffer));

// Read shelf only (the pre-1.4.0 API, kept for callers and tests).
const parseGoodreadsBuffer = async (buffer) => (await parseGoodreadsFull(buffer)).books;

module.exports = { parseGoodreadsBuffer, parseGoodreadsFull, NOT_GOODREADS };
