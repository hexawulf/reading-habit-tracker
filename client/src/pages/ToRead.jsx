// client/src/pages/ToRead.jsx
//
// A7 feature 2: the to-read pile — books on the Goodreads "to-read" and
// "currently-reading" shelves, with counts and total pages per shelf.
import React from 'react';
import { Link } from 'react-router-dom';
import { useReadingData } from '../context/ReadingDataContext';
import './ToRead.css';

const SHELF_LABELS = {
  'currently-reading': 'Currently Reading',
  'to-read': 'To Read',
};

const ToRead = () => {
  const { toRead, loading, error } = useReadingData();

  if (loading) {
    return (
      <div className="loading">
        <div className="spinner"></div>
        <p>Loading your to-read pile...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="error-container">
        <h2>Error Loading Data</h2>
        <p>{error}</p>
      </div>
    );
  }

  const list = Array.isArray(toRead) ? toRead : [];
  if (list.length === 0) {
    return (
      <div className="to-read-page">
        <h1>To-Read Pile</h1>
        <div className="empty-state-panel">
          <h2>Your pile is empty</h2>
          <p>Books on your Goodreads “to-read” and “currently-reading” shelves show up here after you upload your export.</p>
          <div className="empty-state-actions">
            <Link to="/upload" className="btn btn-primary">Upload your Goodreads CSV</Link>
          </div>
        </div>
      </div>
    );
  }

  const shelves = ['currently-reading', 'to-read']
    .map((shelf) => {
      const items = list.filter((b) => b.shelf === shelf);
      const pages = items.reduce((sum, b) => sum + (b.pages || 0), 0);
      return { shelf, items, pages };
    })
    .filter((s) => s.items.length > 0);

  const totalPages = list.reduce((sum, b) => sum + (b.pages || 0), 0);

  return (
    <div className="to-read-page">
      <h1>To-Read Pile</h1>
      <p className="pile-summary">
        {list.length} book{list.length === 1 ? '' : 's'} on your shelves · {totalPages.toLocaleString()} pages total
      </p>
      {shelves.map(({ shelf, items, pages }) => (
        <section className="pile-section" key={shelf}>
          <h2>{SHELF_LABELS[shelf]} <span className="pile-count">{items.length} · {pages.toLocaleString()} pages</span></h2>
          <ul className="pile-list">
            {items.map((b, i) => (
              <li className="pile-item" key={`${b.title}-${i}`}>
                <span className="pile-title">{b.title}</span>
                <span className="pile-author">by {b.author}</span>
                <span className="pile-pages">{b.pages > 0 ? `${b.pages.toLocaleString()} pages` : 'pages unknown'}</span>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
};

export default ToRead;
