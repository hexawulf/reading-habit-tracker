import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import Header from './Header';

// Header now gets its signed-in state from the server via storageService
// (RH-05), not from localStorage. Mock the service so the test controls it.
// Default-exported modules must be mocked as { default: ... } under Vitest.
vi.mock('../services/storageService', () => ({
  default: {
    checkAuth: vi.fn(),
    logout: vi.fn().mockResolvedValue(true),
  },
}));

// A6: Header reads the demo flag from the reading-data context.
const { demoState, mockClearAllData } = vi.hoisted(() => ({
  demoState: { value: false },
  mockClearAllData: vi.fn(),
}));
vi.mock('../context/ReadingDataContext', () => ({
  useReadingData: () => ({ isDemo: demoState.value, clearAllData: mockClearAllData }),
}));

vi.mock('./Auth', () => ({
  default: () => <div data-testid="auth-modal">Auth Modal Content</div>,
}));

vi.mock('./AboutModal', () => ({
  default: ({ onClose }) => (
    <div data-testid="about-modal">
      About Modal Content
      <button onClick={onClose}>Close About</button>
    </div>
  ),
}));

vi.mock('react-icons/fi', () => ({
  FiInfo: () => <svg data-testid="fi-info-icon" />,
  FiGithub: () => <svg data-testid="fi-github-icon" />,
  FiUser: () => <svg data-testid="fi-user-icon" />,
  FiLogOut: () => <svg data-testid="fi-logout-icon" />,
  FiSettings: () => <svg data-testid="fi-settings-icon" />,
  FiSun: () => <svg data-testid="fi-sun-icon" />,
  FiMoon: () => <svg data-testid="fi-moon-icon" />,
}));

import storageService from '../services/storageService';

const renderHeader = () =>
  render(
    <MemoryRouter>
      <Header />
    </MemoryRouter>
  );

// A6: the demo badge renders only while the demo library is loaded.
test('shows the Demo data badge with a Clear demo button only in demo mode', () => {
  storageService.checkAuth.mockResolvedValue({ isAuthenticated: false, user: null });
  demoState.value = true;
  const first = renderHeader();
  expect(screen.getByText('Demo data')).toBeInTheDocument();
  fireEvent.click(screen.getByText('Clear demo'));
  expect(mockClearAllData).toHaveBeenCalledTimes(1);
  first.unmount();
  demoState.value = false;
  renderHeader();
  expect(screen.queryByText('Demo data')).not.toBeInTheDocument();
});

// Set the mocked auth state the server would return.
const setAuth = (isAuthenticated, user = null) => {
  storageService.checkAuth.mockResolvedValue({ isAuthenticated, user });
};

describe('Header Component', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
  });

  test('renders logo, title, and key navigation elements', async () => {
    setAuth(false);
    renderHeader();

    expect(screen.getByAltText('Reading Habit Tracker Logo')).toBeInTheDocument();
    expect(screen.getByText('Reading Tracker')).toBeInTheDocument();
    expect(screen.getByTitle('About Reading Tracker')).toBeInTheDocument();
    expect(screen.getByTitle('GitHub Repository')).toBeInTheDocument();
    // When signed out the account button's title is "Account".
    expect(await screen.findByTitle('Account')).toBeInTheDocument();
  });

  describe('User Authentication and Modals', () => {
    test('shows Auth modal when an unauthenticated user clicks the account icon', async () => {
      setAuth(false);
      renderHeader();

      const userIcon = await screen.findByTitle('Account');
      fireEvent.click(userIcon);

      // C1: Auth is lazy-loaded, so the dialog appears after the chunk resolves.
      expect(await screen.findByTestId('auth-modal')).toBeInTheDocument();
    });

    test('shows the user dropdown when an authenticated user clicks the account button', async () => {
      setAuth(true, { name: 'Test User', picture: 'test.jpg' });
      renderHeader();

      const userAvatarButton = await screen.findByTitle('Test User');
      fireEvent.click(userAvatarButton);

      expect(screen.getByText('Settings')).toBeInTheDocument();
      expect(screen.getByText('Logout')).toBeInTheDocument();
    });

    test('dropdown closes when clicking outside', async () => {
      setAuth(true, { name: 'Test User', picture: 'test.jpg' });
      render(
        <MemoryRouter>
          <div>
            <Header />
            <div data-testid="outside-element">Outside</div>
          </div>
        </MemoryRouter>
      );

      const userAvatarButton = await screen.findByTitle('Test User');
      fireEvent.click(userAvatarButton);
      expect(screen.getByText('Logout')).toBeInTheDocument();

      fireEvent.mouseDown(screen.getByTestId('outside-element'));
      expect(screen.queryByText('Logout')).not.toBeInTheDocument();
    });

    test('handles logout correctly', async () => {
      setAuth(true, { name: 'Test User', picture: 'test.jpg' });

      // Header sets window.location.href on logout; make it writable.
      const originalLocation = window.location;
      delete window.location;
      window.location = { href: '' };

      renderHeader();

      const userAvatarButton = await screen.findByTitle('Test User');
      fireEvent.click(userAvatarButton);

      fireEvent.click(screen.getByText('Logout'));

      await waitFor(() => {
        expect(storageService.logout).toHaveBeenCalledTimes(1);
      });
      await waitFor(() => {
        expect(window.location.href).toBe('/');
      });

      window.location = originalLocation;
    });
  });

  test('shows the About modal when the about icon is clicked, and closes it', async () => {
    setAuth(false);
    renderHeader();

    const aboutIcon = screen.getByTitle('About Reading Tracker');
    fireEvent.click(aboutIcon);

    expect(screen.getByTestId('about-modal')).toBeInTheDocument();

    fireEvent.click(screen.getByText('Close About'));
    expect(screen.queryByTestId('about-modal')).not.toBeInTheDocument();
  });
});

// D1: the header controls are real buttons, so they are reachable with Tab and
// work with Enter/Space (they were <span onClick> / <div onClick> before).
describe('D1 header controls are keyboard-accessible buttons', () => {
  test('About and theme toggle are buttons with accessible names', async () => {
    storageService.checkAuth.mockResolvedValue({ isAuthenticated: false, user: null });
    renderHeader();
    expect(screen.getByRole('button', { name: 'About Reading Tracker' })).toHaveAttribute('type', 'button');
    const theme = screen.getByRole('button', { name: /Switch to (Light|Dark) Mode/ });
    expect(theme).toHaveAttribute('type', 'button');
  });

  test('Logout in the account menu is a button', async () => {
    storageService.checkAuth.mockResolvedValue({ isAuthenticated: true, user: { name: 'Test User' } });
    renderHeader();
    fireEvent.click(await screen.findByTitle('Test User'));
    expect(screen.getByRole('button', { name: /Logout/ })).toBeInTheDocument();
  });
});
