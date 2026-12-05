import { describe, test, expect, vi, beforeEach, afterEach } from 'vitest';
import storageService from './storageService';

// A6: demo data must never reach the server or localStorage, even for a
// signed-in user (it can never end up in an account by accident).
describe('storageService.saveData demo guard (A6)', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    localStorage.clear();
  });

  test('demo payload for a signed-in user sends NO POST to /api/user/data', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ isAuthenticated: true, user: { name: 'u' } }) });
    vi.stubGlobal('fetch', fetchMock);
    const res = await storageService.saveData({ readingData: [{ title: 'Dune (demo)' }], stats: {}, demo: true });
    expect(res).toBe(true);
    expect(fetchMock).not.toHaveBeenCalled(); // not even the auth check
    expect(localStorage.getItem('readingData')).toBeNull();
  });

  test('demo payload for a guest writes nothing to localStorage', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false })); // checkAuth -> not authenticated
    await storageService.saveData({ readingData: [{ title: 'x' }], stats: { totalBooks: 1 }, demo: true });
    expect(localStorage.getItem('readingData')).toBeNull();
    expect(localStorage.getItem('stats')).toBeNull();
  });

  test('non-demo guest save still writes localStorage (regression)', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false }));
    await storageService.saveData({ readingData: [{ title: 'Dune' }], stats: { totalBooks: 1 } });
    expect(JSON.parse(localStorage.getItem('readingData'))).toEqual([{ title: 'Dune' }]);
  });
});
