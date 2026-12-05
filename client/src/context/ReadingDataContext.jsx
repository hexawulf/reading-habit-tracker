import React, { createContext, useContext, useState, useEffect } from 'react';
import storageService from '../services/storageService';
import { generateStats as sharedGenerateStats, calculateGoalProgress as sharedGoalProgress } from '../lib/stats';

export const ReadingDataContext = createContext(null);

export const useReadingData = () => {
  const context = useContext(ReadingDataContext);
  if (!context) {
    throw new Error('useReadingData must be used within a ReadingDataProvider');
  }
  return context;
};

const EMPTY_STATS = {
  totalBooks: 0,
  averageRating: 0,
  readingByYear: {},
  readingByMonth: {},
  ratingDistribution: {},
  bestYear: null,
  worstYear: null,
  averagePerYear: 0,
  averagePerMonth: 0,
  readingPace: { booksPerMonth: 0, booksPerYear: 0, pagesPerDay: 0 },
  pageStats: { totalPages: 0, averageLength: 0, longestBook: { title: '', pages: 0 } },
  topAuthors: [],
  readingByGenre: {}
};

const EMPTY_GOAL_PROGRESS = {
  yearly: { current: 0, target: 52, percentage: 0 },
  monthly: { current: 0, target: 4, percentage: 0 }
};

// Pure functions — thin wrappers over the shared stats module (RH-09) so the
// client and server compute the same numbers. Defined at module scope so their
// references are stable for useEffect deps.

function calculateStats(books) {
  if (!books || books.length === 0) {
    return { ...EMPTY_STATS };
  }
  return { ...EMPTY_STATS, ...sharedGenerateStats(books) };
}

function calculateGoalProgress(books, goals) {
  if (!books || !books.length) {
    return {
      yearly: { current: 0, target: (goals && goals.yearly) || 52, percentage: 0 },
      monthly: { current: 0, target: (goals && goals.monthly) || 4, percentage: 0 },
    };
  }
  return sharedGoalProgress(books, goals);
}

export const ReadingDataProvider = ({ children }) => {
  const [readingData, setReadingData] = useState([]);
  const [stats, setStats] = useState({ ...EMPTY_STATS });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [goals, setGoals] = useState({ yearly: 52, monthly: 4 });
  const [goalProgress, setGoalProgress] = useState({ ...EMPTY_GOAL_PROGRESS });
  // A6: true while the built-in demo library is shown. Demo data is
  // client-side only and never persisted or sent to the server.
  const [isDemo, setIsDemo] = useState(false);
  // A7: the to-read pile (to-read / currently-reading shelves).
  const [toRead, setToRead] = useState([]);

  useEffect(() => {
    const loadLocalData = async () => {
      try {
        const saved = await storageService.loadData();
        let books = [];

        if (Array.isArray(saved?.readingData)) {
          books = saved.readingData;
        } else if (saved?.readingData?.books) {
          books = saved.readingData.books;
        }

        const savedGoals = saved?.goals && saved.goals.yearly
          ? { yearly: saved.goals.yearly, monthly: saved.goals.monthly }
          : { yearly: 52, monthly: 4 };
        setGoals(savedGoals);

        if (Array.isArray(saved?.toRead)) {
          setToRead(saved.toRead);
        }

        if (books.length > 0) {
          const freshStats = calculateStats(books);
          const freshGoalProgress = calculateGoalProgress(books, savedGoals);

          setReadingData(books);
          setStats(freshStats);
          setGoalProgress(freshGoalProgress);
        }
      } catch (err) {
        setError(err.message);
        setReadingData([]);
      } finally {
        setLoading(false);
      }
    };

    loadLocalData();
  }, []); // calculateStats and calculateGoalProgress are module-level — stable references

  const processReadingData = (data) => {
    setLoading(true);
    try {
      const booksToProcess = data?.books
        ? data.books
        : Array.isArray(data)
        ? data
        : readingData;
      // A7: an upload response also carries the to-read pile. A new upload
      // without one empties the pile; re-processing the current books keeps it.
      const toReadToProcess = Array.isArray(data?.toRead)
        ? data.toRead
        : data?.books || Array.isArray(data)
        ? []
        : toRead;
      const calculatedStats = calculateStats(booksToProcess);
      const calculatedGoalProgress = calculateGoalProgress(booksToProcess, goals);

      setReadingData(booksToProcess);
      setToRead(toReadToProcess);
      setStats(calculatedStats);
      setGoalProgress(calculatedGoalProgress);
      setIsDemo(false);

      storageService.saveData({
        readingData: booksToProcess,
        toRead: toReadToProcess,
        stats: calculatedStats,
        goalProgress: calculatedGoalProgress,
        demo: false
      });
    } catch (err) {
      console.error('Error in processReadingData:', err);
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const updateGoals = (yearlyGoal, monthlyGoal) => {
    const newGoals = { yearly: yearlyGoal, monthly: monthlyGoal };
    setGoals(newGoals);

    const newGoalProgress = calculateGoalProgress(readingData, newGoals);
    setGoalProgress(newGoalProgress);

    // Persist the goals so they survive a reload (RH-09). While the demo is
    // loaded, saveData's demo guard keeps the books out of any account.
    storageService.saveData({ readingData, toRead, stats, goalProgress: newGoalProgress, demo: isDemo });
  };

  const clearAllData = () => {
    storageService.clearData();
    setReadingData([]);
    setToRead([]);
    setStats({ ...EMPTY_STATS });
    setGoalProgress({ ...EMPTY_GOAL_PROGRESS });
    setIsDemo(false);
  };

  // A6: load the built-in synthetic demo library (static file, client-side
  // only). Never persisted, never sent to the server.
  const loadDemo = async () => {
    setLoading(true);
    try {
      const res = await fetch('/demo-library.json', { cache: 'no-cache' });
      if (!res.ok) throw new Error('Demo library is unavailable');
      const books = await res.json();
      if (!Array.isArray(books) || books.length === 0) throw new Error('Demo library is empty');
      setReadingData(books);
      setToRead([]); // the demo library has no pile
      setStats(calculateStats(books));
      setGoalProgress(calculateGoalProgress(books, goals));
      setIsDemo(true);
      setError(null);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const contextValue = {
    readingData,
    toRead,
    stats,
    loading,
    error,
    goals,
    goalProgress,
    isDemo,
    processReadingData,
    updateGoals,
    clearAllData,
    loadDemo
  };

  return (
    <ReadingDataContext.Provider value={contextValue}>
      {children}
    </ReadingDataContext.Provider>
  );
};
