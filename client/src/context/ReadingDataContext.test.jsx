import React from 'react';
import { describe, test, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, act, waitFor } from '@testing-library/react';
import { ReadingDataProvider, useReadingData } from './ReadingDataContext';

// A6: the demo library loads client-side from the static file, is flagged
// isDemo, and is cleared by clearAllData; a real upload clears the flag.
vi.mock('../services/storageService', () => ({
  default: {
    loadData: vi.fn().mockResolvedValue({ readingData: [], stats: {}, goals: null }),
    saveData: vi.fn().mockResolvedValue(true),
    clearData: vi.fn().mockResolvedValue(true),
    checkAuth: vi.fn().mockResolvedValue({ isAuthenticated: false, user: null }),
  },
}));

const DEMO = [
  { title: 'Dune (demo)', author: 'Frank Herbert', myRating: 5, pages: 412, dateRead: '2024-03-01' },
  { title: 'Emma (demo)', author: 'Jane Austen', myRating: 4, pages: 416, dateRead: '2024-05-11' },
];

const wrapper = ({ children }) => <ReadingDataProvider>{children}</ReadingDataProvider>;

describe('ReadingDataContext demo (A6)', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => DEMO }));
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    localStorage.clear();
  });

  test('loadDemo fetches /demo-library.json, sets books + stats and isDemo, and persists nothing', async () => {
    const { result } = renderHook(() => useReadingData(), { wrapper });
    await waitFor(() => expect(result.current.loading).toBe(false));

    await act(async () => { await result.current.loadDemo(); });

    expect(fetch).toHaveBeenCalledWith('/demo-library.json', { cache: 'no-cache' });
    expect(result.current.isDemo).toBe(true);
    expect(result.current.readingData).toEqual(DEMO);
    expect(result.current.stats.totalBooks).toBe(2);
    // Demo is never persisted: saveData is not called by loadDemo at all.
    const storageService = (await import('../services/storageService')).default;
    expect(storageService.saveData).not.toHaveBeenCalled();
  });

  test('processReadingData (a real upload) clears the demo flag', async () => {
    const { result } = renderHook(() => useReadingData(), { wrapper });
    await waitFor(() => expect(result.current.loading).toBe(false));
    await act(async () => { await result.current.loadDemo(); });
    expect(result.current.isDemo).toBe(true);

    act(() => { result.current.processReadingData([{ title: 'Real Book', author: 'A', myRating: 3, pages: 100, dateRead: '2025-01-01' }]); });
    expect(result.current.isDemo).toBe(false);
    expect(result.current.readingData[0].title).toBe('Real Book');
  });

  test('A7: an upload sets the pile; a later upload without a pile empties it', async () => {
    const { result } = renderHook(() => useReadingData(), { wrapper });
    await waitFor(() => expect(result.current.loading).toBe(false));
    const pile = [{ title: 'Middlemarch', author: 'George Eliot', pages: 880, shelf: 'to-read' }];
    act(() => { result.current.processReadingData({ books: DEMO, toRead: pile }); });
    expect(result.current.toRead).toEqual(pile);
    act(() => { result.current.processReadingData({ books: DEMO }); });
    expect(result.current.toRead).toEqual([]);
    // Re-processing the current books (no new upload) keeps the pile.
    act(() => { result.current.processReadingData({ books: DEMO, toRead: pile }); });
    act(() => { result.current.processReadingData(); });
    expect(result.current.toRead).toEqual(pile);
  });

  test('clearAllData resets the demo flag and the data', async () => {
    const { result } = renderHook(() => useReadingData(), { wrapper });
    await waitFor(() => expect(result.current.loading).toBe(false));
    await act(async () => { await result.current.loadDemo(); });
    act(() => { result.current.clearAllData(); });
    expect(result.current.isDemo).toBe(false);
    expect(result.current.readingData).toEqual([]);
    expect(result.current.stats.totalBooks).toBe(0);
  });

  test('loadDemo surfaces an error when the static file is missing', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false }));
    const { result } = renderHook(() => useReadingData(), { wrapper });
    await waitFor(() => expect(result.current.loading).toBe(false));
    await act(async () => { await result.current.loadDemo(); });
    expect(result.current.isDemo).toBe(false);
    expect(result.current.error).toMatch(/unavailable/i);
  });
});
