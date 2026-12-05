import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import AboutModal, { APP_VERSION } from './AboutModal';
import pkg from '../../package.json';

// A10: About shows the running version, what is new in it, and a link to the
// release notes of exactly that version.
test('About shows the version, a "What\'s new" list and the release-notes link', () => {
  const onClose = vi.fn();
  render(<AboutModal onClose={onClose} />);
  expect(APP_VERSION).toBe(pkg.version);
  expect(screen.getByText(`Version ${APP_VERSION}`)).toBeInTheDocument();
  const heading = screen.getByRole('heading', { name: `What's new in ${APP_VERSION}` });
  expect(heading.nextElementSibling.querySelectorAll('li').length).toBeGreaterThanOrEqual(4);
  const link = screen.getByRole('link', { name: /release notes/i });
  expect(link).toHaveAttribute('href', `https://github.com/hexawulf/reading-habit-tracker/releases/tag/v${APP_VERSION}`);
  expect(link).toHaveAttribute('rel', expect.stringContaining('noopener'));
  fireEvent.keyDown(document, { key: 'Escape' });
  expect(onClose).toHaveBeenCalled();
});
