// Canonical reading-statistics module (RH-09).
//
// One implementation, shared by the server (CommonJS require) and the client
// (imported by client/src/lib/stats.js, which re-exports this file). Keeping a
// single source stops the server and client from disagreeing on the numbers.
//
// Book shape: { title, author, myRating (0 = unrated), pages, dateRead }.

function toDate(value) {
  if (!value) return null;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}

// Average rating ignores unrated books (myRating <= 0), not counting them as 0.
function averageRating(books) {
  const rated = books.filter((b) => b.myRating && b.myRating > 0);
  if (rated.length === 0) return 0;
  const sum = rated.reduce((acc, b) => acc + b.myRating, 0);
  return parseFloat((sum / rated.length).toFixed(2));
}

function generateStats(books, now = new Date()) {
  const list = Array.isArray(books) ? books : [];
  const totalBooks = list.length;
  const totalPages = list.reduce((sum, b) => sum + (b.pages || 0), 0);

  const readingByYear = {};
  const readingByMonth = {};
  list.forEach((book) => {
    const d = toDate(book.dateRead);
    if (!d) return;
    const year = d.getFullYear();
    const month = d.getMonth();
    readingByYear[year] = (readingByYear[year] || 0) + 1;
    if (!readingByMonth[year]) readingByMonth[year] = Array(12).fill(0);
    readingByMonth[year][month]++;
  });

  const authorCounts = {};
  list.forEach((book) => {
    if (book.author) authorCounts[book.author] = (authorCounts[book.author] || 0) + 1;
  });
  const topAuthors = Object.entries(authorCounts)
    .map(([author, count]) => ({ author, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 10);

  const ratingDistribution = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  list.forEach((book) => {
    if (book.myRating > 0 && book.myRating <= 5) ratingDistribution[book.myRating]++;
  });

  // booksPerYear: books read in the current calendar year (not all books ever).
  const currentYear = now.getFullYear();
  const booksThisYear = list.filter((b) => {
    const d = toDate(b.dateRead);
    return d && d.getFullYear() === currentYear;
  }).length;

  // pagesPerDay: pages read in the last 365 days / 365 (not all pages / 365).
  const yearAgo = new Date(now.getTime() - 365 * 24 * 60 * 60 * 1000);
  const pagesLastYear = list.reduce((sum, b) => {
    const d = toDate(b.dateRead);
    if (d && d >= yearAgo && d <= now) return sum + (b.pages || 0);
    return sum;
  }, 0);

  const readingPace = {
    booksPerYear: booksThisYear,
    booksPerMonth: parseFloat((booksThisYear / 12).toFixed(2)),
    pagesPerDay: parseFloat((pagesLastYear / 365).toFixed(2)),
  };

  let longestBook = { title: '', author: '', pages: 0 };
  let shortestBook = { title: '', author: '', pages: Number.MAX_SAFE_INTEGER };
  list.forEach((book) => {
    if ((book.pages || 0) > longestBook.pages) {
      longestBook = { title: book.title, author: book.author, pages: book.pages };
    }
    if (book.pages > 0 && book.pages < shortestBook.pages) {
      shortestBook = { title: book.title, author: book.author, pages: book.pages };
    }
  });
  if (shortestBook.pages === Number.MAX_SAFE_INTEGER) {
    shortestBook = { title: '', author: '', pages: 0 };
  }
  const averageLength = totalBooks ? Math.round(totalPages / totalBooks) : 0;

  return {
    totalBooks,
    totalPages,
    averageRating: averageRating(list),
    readingByYear,
    readingByMonth,
    readingByGenre: {},
    topAuthors,
    ratingDistribution,
    readingPace,
    pageStats: { totalPages, averageLength, longestBook, shortestBook },
  };
}

// Goal progress against the user's stored goals (not hard-coded 52 / 4).
function calculateGoalProgress(books, goals, now = new Date()) {
  const yearlyTarget = goals && goals.yearly > 0 ? goals.yearly : 52;
  const monthlyTarget = goals && goals.monthly > 0 ? goals.monthly : 4;
  const list = Array.isArray(books) ? books : [];
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth();

  const booksThisYear = list.filter((b) => {
    const d = toDate(b.dateRead);
    return d && d.getFullYear() === currentYear;
  }).length;

  const booksThisMonth = list.filter((b) => {
    const d = toDate(b.dateRead);
    return d && d.getFullYear() === currentYear && d.getMonth() === currentMonth;
  }).length;

  return {
    yearly: {
      current: booksThisYear,
      target: yearlyTarget,
      percentage: yearlyTarget > 0 ? Math.round((booksThisYear / yearlyTarget) * 100) : 0,
    },
    monthly: {
      current: booksThisMonth,
      target: monthlyTarget,
      percentage: monthlyTarget > 0 ? Math.round((booksThisMonth / monthlyTarget) * 100) : 0,
    },
  };
}

// A7 feature 1: pace-to-goal projection for the current year. Given the books
// read so far this year, project the year-end total at the current pace and
// say whether the yearly goal is on track; also the per-day rate still needed.
function calculatePaceToGoal(books, goals, now = new Date()) {
  const target = goals && goals.yearly > 0 ? goals.yearly : 52;
  const year = now.getFullYear();
  const start = new Date(year, 0, 1);
  const daysTotal = Math.round((new Date(year, 11, 31).getTime() - start.getTime()) / 86400000) + 1;
  const daysElapsed = Math.min(daysTotal, Math.max(1, Math.floor((now.getTime() - start.getTime()) / 86400000) + 1));
  const list = Array.isArray(books) ? books : [];
  const booksThisYear = list.filter((b) => {
    const d = toDate(b.dateRead);
    return d && d.getFullYear() === year;
  }).length;
  const projected = booksThisYear * (daysTotal / daysElapsed);
  const remaining = Math.max(0, target - booksThisYear);
  const daysLeft = Math.max(1, daysTotal - daysElapsed + 1);
  return {
    year,
    booksThisYear,
    target,
    daysElapsed,
    daysTotal,
    projected: Math.round(projected * 10) / 10,
    onTrack: projected >= target,
    remaining,
    perDayNeeded: Math.round((remaining / daysLeft) * 100) / 100
  };
}

module.exports = { generateStats, calculateGoalProgress, calculatePaceToGoal, averageRating };
