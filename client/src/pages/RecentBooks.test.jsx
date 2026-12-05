import React from 'react';
import { render, screen, fireEvent, within } from '@testing-library/react';
import RecentBooks from './RecentBooks';
import { useReadingData } from '../context/ReadingDataContext';

vi.mock('../context/ReadingDataContext');

const books = Array.from({ length: 25 }, (_, i) => ({
  title: `Book ${i + 1}`,
  author: i === 0 ? 'Ursula K. Le Guin' : `Author ${i + 1}`,
  myRating: (i % 5) + 1,
  pages: 100 + i,
  dateRead: `${2020 + (i % 3)}-03-0${(i % 9) + 1}T12:00:00.000Z`,
}));

const rows = () => within(screen.getAllByRole('rowgroup')[1]).queryAllByRole('row');

describe('A7 book list search and filters', () => {
  beforeEach(() => {
    useReadingData.mockReturnValue({ readingData: books, loading: false, error: null });
  });

  test('search narrows the list and resets to page 1', () => {
    render(<RecentBooks />);
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    expect(screen.getByText(/Showing 11-20 of 25 books/)).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Search:'), { target: { value: 'le guin' } });
    expect(rows()).toHaveLength(1);
    expect(screen.getByText('Book 1')).toBeInTheDocument();
    expect(screen.getByText(/Showing 1-1 of 1 books/)).toBeInTheDocument();
  });

  test('year filter offers the read years and filters by them', () => {
    render(<RecentBooks />);
    const year = screen.getByLabelText('Year:');
    expect(within(year).getAllByRole('option').map((o) => o.value)).toEqual(['', '2022', '2021', '2020', 'none']);
    fireEvent.change(year, { target: { value: '2021' } });
    expect(screen.getByText(/of 8 books/)).toBeInTheDocument();
  });

  test('no match shows a message and Clear filters restores the list', () => {
    render(<RecentBooks />);
    fireEvent.change(screen.getByLabelText('Search:'), { target: { value: 'zzz-nothing' } });
    expect(screen.getByRole('status')).toHaveTextContent('No books match these filters.');
    expect(screen.getByText('Showing 0 of 25 books')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Next' })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Clear filters' }));
    expect(screen.getByText(/Showing 1-10 of 25 books/)).toBeInTheDocument();
  });
});
