import React, { useState, useEffect, useRef, lazy, Suspense } from 'react';
import { Link } from 'react-router-dom';
import './Header.css';
// C1: the sign-in dialog's JS (and the Firebase SDK it imports) loads only
// when it is opened. Its CSS stays eager, in the same cascade position as
// before (Auth.css also holds a global button:hover rule).
import './Auth.css';
import AboutModal from './AboutModal';
import storageService from '../services/storageService';
import { useReadingData } from '../context/ReadingDataContext';
import { FiInfo, FiGithub, FiUser, FiLogOut, FiSettings, FiSun, FiMoon } from 'react-icons/fi'; // Added icons

const Auth = lazy(() => import('./Auth'));

const Header = () => { // Removed toggleSidebar prop
  const { isDemo, clearAllData } = useReadingData();
  const [theme, setTheme] = useState(localStorage.getItem('theme') || 'dark');
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [showUserDropdown, setShowUserDropdown] = useState(false);
  const [showAboutModal, setShowAboutModal] = useState(false);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [userName, setUserName] = useState(null);
  const [userPhoto, setUserPhoto] = useState(null);
  const dropdownRef = useRef(null);

  // Signed-in state is authoritative from the server, not localStorage.
  useEffect(() => {
    let active = true;
    storageService.checkAuth().then(({ isAuthenticated: authed, user }) => {
      if (!active) return;
      setIsAuthenticated(authed);
      setUserName(user?.name || null);
      setUserPhoto(user?.picture || null);
    });
    return () => { active = false; };
  }, []);

  // Effect to apply theme class to body and save to localStorage
  useEffect(() => {
    if (theme === 'light') {
      document.body.classList.add('light-theme');
    } else {
      document.body.classList.remove('light-theme');
    }
    localStorage.setItem('theme', theme);
  }, [theme]);

  const toggleTheme = () => {
    const newTheme = theme === 'dark' ? 'light' : 'dark';
    setTheme(newTheme);
    // No need to directly manipulate localStorage or body class here, useEffect handles it.
  };

  const toggleAboutModal = () => {
    setShowAboutModal(prev => !prev);
  };

  const handleLogout = async () => {
    await storageService.logout();
    setShowUserDropdown(false); // Close dropdown
    window.location.href = '/';
  };

  const handleUserIconClick = () => {
    if (!isAuthenticated) {
      setShowAuthModal(true);
      setShowUserDropdown(false); // Ensure dropdown is closed
    } else {
      setShowUserDropdown(prev => !prev);
    }
  };
  
  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setShowUserDropdown(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [dropdownRef]);


  return (
    <header className="app-header">
      <div className="header-content">
        <Link to="/" className="logo">
          <img src="/logo.svg" alt="Reading Habit Tracker Logo" className="header-logo" />
          <h1>Reading Tracker</h1> {/* Simplified title */}
        </Link>
        
        <nav className="header-nav-items"> {/* Renamed class for clarity */}
          {isDemo && (
            <span className="demo-badge" title="You are viewing built-in demo data. It is not saved anywhere.">
              Demo data
              <button type="button" className="demo-clear" onClick={clearAllData}>Clear demo</button>
            </span>
          )}
          {/* D1: real buttons, so Tab reaches them and Enter/Space work. */}
          <button
            type="button"
            className="nav-link nav-button about-icon"
            onClick={toggleAboutModal}
            title="About Reading Tracker"
            aria-label="About Reading Tracker"
          >
            <FiInfo aria-hidden="true" />
          </button>
          <button
            type="button"
            className="nav-link nav-button theme-toggle-icon"
            onClick={toggleTheme}
            title={theme === 'dark' ? "Switch to Light Mode" : "Switch to Dark Mode"}
            aria-label={theme === 'dark' ? "Switch to Light Mode" : "Switch to Dark Mode"}
            style={{ marginLeft: '10px' }}
          >
            {theme === 'dark' ? <FiSun aria-hidden="true" /> : <FiMoon aria-hidden="true" />}
          </button>
          <a
            href="https://github.com/hexawulf/reading-habit-tracker" 
            target="_blank" 
            rel="noopener noreferrer" 
            className="nav-link"
            title="GitHub Repository"
          >
            <FiGithub /> <span className="nav-link-text">GitHub</span>
          </a>
          
          <div className="user-menu" ref={dropdownRef}>
            <button className="user-avatar-button" onClick={handleUserIconClick} title={isAuthenticated ? userName : "Account"}>
              {isAuthenticated && userPhoto ? (
                <img src={userPhoto} alt={userName || "User"} className="user-avatar-img" />
              ) : (
                <FiUser className="user-avatar-icon" />
              )}
              {isAuthenticated && <span className="user-name-display">{userName}</span>}
            </button>

            {isAuthenticated && showUserDropdown && (
              <div className="dropdown-menu">
                <Link to="/settings" className="dropdown-item" onClick={() => setShowUserDropdown(false)}>
                  <FiSettings /> Settings
                </Link>
                <button type="button" className="dropdown-item dropdown-button" onClick={handleLogout}>
                  <FiLogOut aria-hidden="true" /> Logout
                </button>
              </div>
            )}
          </div>
        </nav>
      </div>

      {showAuthModal && !isAuthenticated && (
        <div className="auth-modal-overlay" onClick={() => setShowAuthModal(false)}>
          <div className="auth-modal" onClick={e => e.stopPropagation()}>
            <Suspense fallback={<p className="auth-loading" role="status">Loading sign-in…</p>}>
              <Auth onClose={() => setShowAuthModal(false)} />
            </Suspense>
          </div>
        </div>
      )}
      {showAboutModal && (
        <AboutModal onClose={toggleAboutModal} />
      )}
    </header>
  );
};

export default Header;