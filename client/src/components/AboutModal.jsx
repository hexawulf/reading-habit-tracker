import React, { useEffect } from 'react';
import './AboutModal.css';

// A10: kept in sync with package.json, CHANGELOG and README by
// tests/version-sync.test.js; the release commit bumps all four.
export const APP_VERSION = '1.4.1';
const RELEASED = 'December 2026';
const RELEASE_NOTES_URL = `https://github.com/hexawulf/reading-habit-tracker/releases/tag/v${APP_VERSION}`;

const AboutModal = ({ onClose }) => {
  // Close on Escape for keyboard accessibility.
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  return (
    <div className="about-modal-overlay">
      <div className="about-modal" role="dialog" aria-modal="true" aria-label="About Reading Habit Tracker">
        <button
          className="about-modal-close-button"
          onClick={onClose}
          aria-label="Close"
        >
          &times;
        </button>

        <h2>About Reading Habit Tracker</h2>
        <p>A web application for tracking and visualizing your reading habits using Goodreads export data.</p>

        <p>Version {APP_VERSION}</p>
        <p>Released: {RELEASED}</p>

        <h3>Overview</h3>
        <p>
          Reading Habit Tracker allows you to upload your Goodreads library export CSV and provides insightful visualizations and statistics about your reading history. Your CSV is parsed in memory and never stored on the server. Your data stays in your browser, and if you sign in, it is saved to your own account so you can see it on other devices.
        </p>

        <h3>✨ Features</h3>
        <ul>
          <li>Direct Goodreads CSV Import</li>
          <li>Comprehensive Dashboard for quick overviews</li>
          <li>Yearly and Monthly Reading Goal Tracking</li>
          <li>Interactive Charts & Graphs for in-depth analysis</li>
          <li>Top Author & Genre Statistics</li>
          <li>Reading Pace & Progress Insights</li>
          <li>Fully Responsive Design (Desktop & Mobile)</li>
          <li>Optional sign-in (Google or email) to keep your data in your account</li>
        </ul>

        <h3>📤 How to Get Your Goodreads Data</h3>
        <ol className="list-decimal ml-6">
          <li>Log in to your Goodreads account</li>
          <li>Navigate to <strong>My Books</strong></li>
          <li>Click on <strong>Import and Export</strong> in the bottom left sidebar</li>
          <li>Select <strong>Export Library</strong></li>
          <li>Download the CSV file and upload it to this app</li>
        </ol>

        <h3>🛠️ Tech Stack</h3>
        <ul>
          <li><strong>Frontend:</strong> React, React Router, Recharts, Vite</li>
          <li><strong>Backend:</strong> Node.js, Express, MongoDB (Mongoose)</li>
          <li><strong>Auth:</strong> Firebase (Google sign-in), sessions</li>
          <li><strong>Security:</strong> Helmet (CSP), rate limiting</li>
          <li><strong>Data Processing:</strong> CSV Parser, Day.js</li>
          <li><strong>Styling:</strong> Custom CSS</li>
        </ul>

        <h3>What's new in {APP_VERSION}</h3>
        <ul>
          <li>Security update: a new MongoDB driver that fixes one critical and one high advisory</li>
          <li>
            From 1.4.0:
            <ul>
              <li>Try the demo library: explore every view without a Goodreads export or an account</li>
              <li>To-Read Pile: your to-read and currently-reading shelves, with book and page totals</li>
              <li>Search and filter your books by title, author, rating and year read</li>
              <li>Pace to Goal: a year-end projection and the books per week you still need</li>
              <li>Faster first load, keyboard-friendly header and better contrast in both themes</li>
              <li>Security hardening: sign-in rate limits, an Origin check and stronger password hashing</li>
            </ul>
          </li>
        </ul>
        <p>
          <a href={RELEASE_NOTES_URL} target="_blank" rel="noopener noreferrer">
            Full release notes for {APP_VERSION}
          </a>
        </p>

        <h3>Contact</h3>
        <p>
          <strong>Developer</strong>
          <br />
          Erling Wulf Weinreich (0xWulf) ·{' '}
          <a href="mailto:dev@0xwulf.dev">dev@0xwulf.dev</a>
        </p>
        <p>
          GitHub:{' '}
          <a
            href="https://github.com/hexawulf/reading-habit-tracker"
            target="_blank"
            rel="noopener noreferrer"
          >
            reading-habit-tracker
          </a>
        </p>
      </div>
    </div>
  );
};

export default AboutModal;
