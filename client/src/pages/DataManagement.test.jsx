import React from 'react';
import { render, screen } from '@testing-library/react';
import DataManagementPage from './DataManagement';
import { useReadingData } from '../context/ReadingDataContext';

vi.mock('../context/ReadingDataContext');

// D1: the page told every user their data "is not sent to any server" and
// "we do not ... store ... your reading data on our servers". That is true for
// guests only; a signed-in user's book list is stored with their account.
test('privacy copy describes guest and signed-in storage truthfully', () => {
  useReadingData.mockReturnValue({
    readingData: [], stats: {}, goalProgress: {}, processReadingData: vi.fn(), clearAllData: vi.fn(),
  });
  const { container } = render(<DataManagementPage />);
  const text = container.textContent;
  expect(text).not.toMatch(/not sent to any server/i);
  expect(text).not.toMatch(/do not collect, store, or share/i);
  expect(text).toMatch(/As a guest, your data stays in this browser/);
  expect(text).toMatch(/signed in, your book list is saved to your account/i);
  expect(screen.getByText(/deletes your reading data from this browser and, when you are signed in, from your account/i))
    .toBeInTheDocument();
});
