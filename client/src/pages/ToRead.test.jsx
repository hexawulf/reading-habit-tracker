import React from 'react';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import ToRead from './ToRead';
import { useReadingData } from '../context/ReadingDataContext';

vi.mock('../context/ReadingDataContext');

const renderPage = (value) => {
  useReadingData.mockReturnValue({ loading: false, error: null, toRead: [], ...value });
  return render(<MemoryRouter><ToRead /></MemoryRouter>);
};

describe('A7 To-Read Pile page', () => {
  test('groups by shelf with counts and page totals', () => {
    renderPage({
      toRead: [
        { title: 'Neuromancer', author: 'William Gibson', pages: 271, shelf: 'to-read' },
        { title: 'Snow Crash', author: 'Neal Stephenson', pages: 1000, shelf: 'to-read' },
        { title: 'The Hobbit', author: 'J.R.R. Tolkien', pages: 310, shelf: 'currently-reading' },
        { title: 'Mystery', author: 'Anon', pages: 0, shelf: 'to-read' },
      ],
    });
    expect(screen.getByText(/4 books on your shelves · 1,581 pages total/)).toBeInTheDocument();
    const headings = screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent);
    expect(headings[0]).toMatch(/Currently Reading\s*1 · 310 pages/);
    expect(headings[1]).toMatch(/To Read\s*3 · 1,271 pages/);
    expect(screen.getByText('pages unknown')).toBeInTheDocument();
  });

  test('empty pile shows an upload call to action', () => {
    renderPage({ toRead: [] });
    expect(screen.getByText('Your pile is empty')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Upload your Goodreads CSV/ })).toHaveAttribute('href', '/upload');
  });

  test('titles render as text, never as HTML', () => {
    renderPage({ toRead: [{ title: '<img src=x onerror=alert(1)>', author: 'X', pages: 1, shelf: 'to-read' }] });
    expect(screen.getByText('<img src=x onerror=alert(1)>')).toBeInTheDocument();
    expect(document.querySelector('img')).toBeNull();
  });
});
