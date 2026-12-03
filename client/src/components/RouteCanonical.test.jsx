import React from 'react';
import { render } from '@testing-library/react';
import { MemoryRouter, Link, Routes, Route } from 'react-router-dom';
import { act } from 'react';
import RouteCanonical from './RouteCanonical';

const canonicalHref = () => document.querySelector('link[rel="canonical"]')?.getAttribute('href');

describe('RouteCanonical', () => {
  beforeEach(() => {
    document.head.innerHTML = '<link rel="canonical" href="https://mybooks.example.test/">';
  });

  it.each(['/reading-stats', '/data-management', '/upload', '/recent-books', '/top-authors', '/monthly-progress', '/yearly-progress'])(
    'points the canonical at %s',
    (path) => {
      render(
        <MemoryRouter initialEntries={[`${path}?x=1#top`]}>
          <RouteCanonical />
        </MemoryRouter>,
      );
      expect(canonicalHref()).toBe(window.location.origin + path);
    },
  );

  it('follows route changes and keeps a single canonical link', () => {
    const { getByText } = render(
      <MemoryRouter initialEntries={['/']}>
        <RouteCanonical />
        <Link to="/top-authors">go</Link>
        <Routes>
          <Route path="*" element={null} />
        </Routes>
      </MemoryRouter>,
    );
    expect(canonicalHref()).toBe(window.location.origin + '/');
    act(() => getByText('go').click());
    expect(canonicalHref()).toBe(window.location.origin + '/top-authors');
    expect(document.querySelectorAll('link[rel="canonical"]')).toHaveLength(1);
  });

  it('creates the canonical link when the shell has none', () => {
    document.head.innerHTML = '';
    render(
      <MemoryRouter initialEntries={['/upload']}>
        <RouteCanonical />
      </MemoryRouter>,
    );
    expect(canonicalHref()).toBe(window.location.origin + '/upload');
  });
});
