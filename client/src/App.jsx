import React, { useState, lazy, Suspense } from 'react';
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import { ReadingDataProvider } from './context/ReadingDataContext';
import './App.css';

// Import components
import Header from './components/Header';
import Sidebar from './components/Sidebar';
import Footer from './components/Footer';
import FileUpload from './components/FileUpload'; // Added FileUpload import
import RouteCanonical from './components/RouteCanonical';

// Import pages
// C1: the chart pages' JS (Recharts) is split into chunks loaded on first
// visit (see the lazy() calls below). Their CSS stays eager, imported here in
// the same order as before, so the cascade does not depend on which pages a
// visitor has opened (several page stylesheets hold unscoped rules).
import './pages/Dashboard.css';
import './styles/chart-page.css';
import './pages/YearlyProgress.css';
import './pages/MonthlyProgress.css';
import RecentBooks from './pages/RecentBooks';
import ToRead from './pages/ToRead';
import TopAuthors from './pages/TopAuthors';
import './pages/ReadingStats.css';
import DataManagement from './pages/DataManagement';
import Settings from './pages/Settings';
import AuthorBooks from './pages/AuthorBooks';

const Dashboard = lazy(() => import('./pages/Dashboard'));
const YearlyProgress = lazy(() => import('./pages/YearlyProgress'));
const MonthlyProgress = lazy(() => import('./pages/MonthlyProgress'));
const ReadingStats = lazy(() => import('./pages/ReadingStats'));

function App() {
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  const toggleSidebar = () => {
    setIsSidebarOpen(!isSidebarOpen);
  };

  return (
    <Router>
      <RouteCanonical />
      <ReadingDataProvider>
        <div className="app">
          <Header toggleSidebar={toggleSidebar} />
          <div className="main-content">
            <Sidebar />
            <div className="content">
            <Suspense fallback={<div className="loading" role="status"><div className="spinner"></div><p>Loading…</p></div>}>
            <Routes>
              <Route path="/" element={<Dashboard />} />
              <Route path="/monthly-progress" element={<MonthlyProgress />} />
              <Route path="/yearly-progress" element={<YearlyProgress />} />
              <Route path="/recent-books" element={<RecentBooks />} />
              <Route path="/to-read" element={<ToRead />} />
              <Route path="/top-authors" element={<TopAuthors />} />
              <Route path="/data-management" element={<DataManagement />} />
              <Route path="/upload" element={<FileUpload />} />
              <Route path="/settings" element={<Settings />} />
              <Route path="/reading-stats" element={<ReadingStats />} />
              <Route path="/author/:name" element={<AuthorBooks />} />
            </Routes>
            </Suspense>
          </div>
        </div>
        <Footer />
      </div>
      </ReadingDataProvider>
    </Router>
  );
}

export default App;