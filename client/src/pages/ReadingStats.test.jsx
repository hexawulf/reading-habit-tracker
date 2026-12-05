import React from 'react';
import { render, screen } from '@testing-library/react';
import ReadingStats from './ReadingStats';
import { useReadingData } from '../context/ReadingDataContext';

vi.mock('../context/ReadingDataContext');
vi.mock('recharts', () => {
  const Pass = ({ children }) => <div>{children}</div>;
  const Leaf = () => null;
  return {
    ResponsiveContainer: Pass,
    PieChart: Pass,
    Pie: Pass,
    Cell: Leaf,
    Tooltip: Leaf,
    Legend: Leaf,
    XAxis: Leaf,
    YAxis: Leaf,
    CartesianGrid: Leaf,
    Bar: Leaf,
    BarChart: ({ data }) => (
      <ul data-testid="page-ranges">
        {data.map((d) => <li key={d.name}>{`${d.name}: ${d.count}`}</li>)}
      </ul>
    ),
  };
});

// D1: "Books by Page Count" read stats.readingData, which the stats object
// never has, so it always said "No page data available." (every version).
test('Books by Page Count groups the books by their page counts', () => {
  useReadingData.mockReturnValue({
    loading: false,
    error: null,
    readingData: [
      { title: 'A', author: 'X', myRating: 4, pages: 90 },
      { title: 'B', author: 'X', myRating: 5, pages: 350 },
      { title: 'C', author: 'Y', myRating: 3, pages: 380 },
      { title: 'D', author: 'Y', myRating: 0, pages: 1200 },
      { title: 'E', author: 'Z', myRating: 2, pages: 0 },
    ],
    stats: {
      totalBooks: 5,
      ratingDistribution: { 1: 0, 2: 1, 3: 1, 4: 1, 5: 1 },
      readingPace: { booksPerYear: 1, booksPerMonth: 1, pagesPerDay: 1 },
      pageStats: { averageLength: 404, longestBook: { title: 'D', pages: 1200 }, shortestBook: { title: 'A', pages: 90 } },
    },
  });
  render(<ReadingStats />);
  expect(screen.queryByText('No page data available.')).not.toBeInTheDocument();
  const ranges = screen.getByTestId('page-ranges').textContent;
  expect(ranges).toContain('1-100: 1');
  expect(ranges).toContain('301-400: 2');
  expect(ranges).toContain('500+: 1');
  // Books without a page count are not put in the 0-100 bucket.
  expect(ranges).not.toContain('1-100: 2');
});
