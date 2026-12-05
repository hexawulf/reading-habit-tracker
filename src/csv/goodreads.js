// src/csv/goodreads.js
//
// Goodreads CSV parsing and book normalization helpers. Extracted verbatim from
// server.js (Tier-S modularization) so the parsing logic is independently
// testable and the route modules stay thin. Behaviour is unchanged: only rows
// whose "Exclusive Shelf" is "read" are kept, and each book is normalized to
// { title, author, myRating, pages, dateRead }.
//
// author: 0xWulf
// description: Goodreads export CSV -> normalized book array
// date modified: 2026-11-22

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

// Parse a readable stream of Goodreads CSV into a normalized book array.
// Only the known Goodreads column names are read from each row, so hostile
// column names (__proto__, constructor, …) can never flow into a book object.
const parseGoodreadsStream = (stream) =>
  new Promise((res, rej) => {
    const books = [];
    let rows = 0;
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
      .on('data', (row) => {
        if (settled) return;
        if (++rows > MAX_ROWS()) {
          return fail(new Error(`CSV has too many rows (max ${MAX_ROWS()})`));
        }
        if ((row['Exclusive Shelf'] || '').trim().toLowerCase() !== 'read') return;
        books.push({
          title: row['Title']?.trim() || '(Untitled)',
          author: row['Author']?.trim() || 'Unknown',
          myRating: parseInt(row['My Rating'] || '0', 10) || 0,
          pages: parseInt(row['Number of Pages'] || '0', 10) || 0,
          dateRead: parseDate(row['Date Read'])
        });
      })
      .on('error', (e) => fail(new Error('CSV parse failed: ' + e.message)))
      .on('end', () => {
        if (settled) return;
        settled = true;
        res(books);
      });
  });

// Parse an uploaded CSV held in memory (no file is ever written to disk).
const parseGoodreadsBuffer = (buffer) => parseGoodreadsStream(Readable.from(buffer));

module.exports = { parseGoodreadsBuffer };
