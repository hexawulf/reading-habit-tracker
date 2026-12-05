import React from 'react';
import { describe, test, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import FileUpload from './FileUpload';
import { useReadingData } from '../context/ReadingDataContext';

vi.mock('../context/ReadingDataContext');

// A7: the upload response carries the to-read pile; FileUpload must hand it
// to the context, or the pile view stays empty after a real upload.
describe('FileUpload passes the whole upload response on (A7)', () => {
  const processReadingData = vi.fn().mockResolvedValue(undefined);

  beforeEach(() => {
    useReadingData.mockReturnValue({ processReadingData, loadDemo: vi.fn() });
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        data: {
          books: [{ title: 'Dune', author: 'Frank Herbert', myRating: 5, pages: 412, dateRead: '2023-01-02' }],
          stats: { totalBooks: 1 },
          toRead: [{ title: 'Middlemarch', author: 'George Eliot', pages: 880, shelf: 'to-read' }],
        },
      }),
    }));
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    processReadingData.mockClear();
  });

  test('books, stats and toRead reach processReadingData', async () => {
    const { container } = render(<MemoryRouter><FileUpload /></MemoryRouter>);
    const file = new File(['Title,Author\n'], 'export.csv', { type: 'text/csv' });
    fireEvent.change(container.querySelector('input#file'), { target: { files: [file] } });
    fireEvent.click(screen.getByRole('button', { name: 'Upload File' }));
    await waitFor(() => expect(processReadingData).toHaveBeenCalledTimes(1));
    expect(processReadingData.mock.calls[0][0]).toEqual({
      books: [{ title: 'Dune', author: 'Frank Herbert', myRating: 5, pages: 412, dateRead: '2023-01-02' }],
      stats: { totalBooks: 1 },
      toRead: [{ title: 'Middlemarch', author: 'George Eliot', pages: 880, shelf: 'to-read' }],
    });
  });
});
