import { filterBooks, readYears, yearRead } from './bookFilters';

const BOOKS = [
  { title: 'Dune', author: 'Frank Herbert', myRating: 5, dateRead: '2023-01-02T00:00:00.000Z' },
  { title: 'Cien años de soledad', author: 'Gabriel García Márquez', myRating: 4, dateRead: '2024-06-01T12:00:00.000Z' },
  { title: '1984', author: 'George Orwell', myRating: 3, dateRead: null },
  { title: '2001/01/01', author: 'Date-like Title', myRating: 0, dateRead: 'garbage' },
];

describe('A7 bookFilters', () => {
  test('search matches title or author, case- and accent-insensitive, all words', () => {
    expect(filterBooks(BOOKS, { query: 'dune' }).map((b) => b.title)).toEqual(['Dune']);
    expect(filterBooks(BOOKS, { query: 'garcia anos' }).map((b) => b.title)).toEqual(['Cien años de soledad']);
    expect(filterBooks(BOOKS, { query: 'ORWELL 1984' })).toHaveLength(1);
    expect(filterBooks(BOOKS, { query: 'herbert orwell' })).toHaveLength(0);
  });

  test('number- and date-like queries are plain text, not parsed', () => {
    expect(filterBooks(BOOKS, { query: '1984' }).map((b) => b.title)).toEqual(['1984']);
    expect(filterBooks(BOOKS, { query: '2001/01' }).map((b) => b.title)).toEqual(['2001/01/01']);
    expect(filterBooks(BOOKS, { query: '.*' })).toHaveLength(0); // no regex semantics
  });

  test('min rating and year filters combine; "none" = no valid read date', () => {
    expect(filterBooks(BOOKS, { minRating: 4 })).toHaveLength(2);
    expect(filterBooks(BOOKS, { year: '2024' }).map((b) => b.title)).toEqual(['Cien años de soledad']);
    expect(filterBooks(BOOKS, { year: 'none' }).map((b) => b.title)).toEqual(['1984', '2001/01/01']);
    expect(filterBooks(BOOKS, { year: '2023', minRating: 5, query: 'dune' })).toHaveLength(1);
    expect(filterBooks(BOOKS, {})).toHaveLength(4);
  });

  test('readYears is distinct and newest first; bad input is safe', () => {
    expect(readYears(BOOKS)).toEqual(['2024', '2023']);
    expect(readYears(null)).toEqual([]);
    expect(filterBooks(undefined, { query: 'x' })).toEqual([]);
    expect(yearRead({ dateRead: 'nope' })).toBe('');
  });
});
