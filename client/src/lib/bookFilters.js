// client/src/lib/bookFilters.js
//
// A7 feature 3: search and filters for the book list (Recent Books).
// Pure functions so they are unit-tested without rendering.

/** Year a book was read, as a string, or '' when the date is missing/invalid. */
export function yearRead(book) {
  if (!book || !book.dateRead) return '';
  const d = new Date(book.dateRead);
  return Number.isNaN(d.getTime()) ? '' : String(d.getFullYear());
}

/** Distinct read years, newest first. */
export function readYears(books) {
  const years = new Set();
  for (const b of Array.isArray(books) ? books : []) {
    const y = yearRead(b);
    if (y) years.add(y);
  }
  return [...years].sort((a, b) => Number(b) - Number(a));
}

const norm = (s) =>
  String(s ?? '')
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase();

/**
 * Filter books by a free-text query (title or author, case- and
 * accent-insensitive, every word must match), a minimum rating and a read year
 * ('' = all years, 'none' = books without a read date).
 */
export function filterBooks(books, { query = '', minRating = 0, year = '' } = {}) {
  const words = norm(query).split(/\s+/).filter(Boolean);
  return (Array.isArray(books) ? books : []).filter((b) => {
    if (minRating > 0 && (b.myRating || 0) < minRating) return false;
    if (year === 'none' && yearRead(b) !== '') return false;
    if (year && year !== 'none' && yearRead(b) !== year) return false;
    if (words.length > 0) {
      const hay = `${norm(b.title)} ${norm(b.author)}`;
      if (!words.every((w) => hay.includes(w))) return false;
    }
    return true;
  });
}
