// src/routes/data.js
//
// Data routes extracted from server.js (Tier-S modularization):
//   POST   /api/upload        (5 MB in-memory multer + 10 / 15 min rate limit)
//   GET    /api/user/data
//   POST   /api/user/data
//   DELETE /api/user/data
//
// Behaviour, status codes, the 5 MB upload cap, the per-IP upload rate limit,
// the 20,000-book payload validation and the response shapes are all unchanged.
// The router is mounted at the app root so the full paths stay identical.
//
// author: 0xWulf
// description: Express router for CSV upload and user reading-data CRUD
// date modified: 2026-11-22

const express = require('express');
const multer = require('multer');
const path = require('path');
// Same CJS/ESM types mismatch as helmet: callable at runtime, not per d.ts.
const rateLimit = /** @type {any} */ (require('express-rate-limit'));
const logger = require('../logger');
const User = require('../../models/User');
const { parseGoodreadsFull, NOT_GOODREADS } = require('../csv/goodreads');
const { generateStats } = require('../../shared/stats');

const router = express.Router();

// Validate a saved book array (RH-10, hardened A2-6). Returns an error string,
// or null. Keys like __proto__/constructor/prototype are rejected outright so a
// crafted JSON body can never pollute prototypes on the way into MongoDB.
const MAX_BOOKS = 20000;
const DANGEROUS_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
function hasDangerousKeys(obj) {
  return Object.keys(obj).some((k) => DANGEROUS_KEYS.has(k));
}
function validateBooks(books) {
  if (!Array.isArray(books)) {
    return 'readingData must be an array';
  }
  if (books.length > MAX_BOOKS) {
    return `Too many books (max ${MAX_BOOKS})`;
  }
  for (const b of books) {
    if (b === null || typeof b !== 'object' || Array.isArray(b)) {
      return 'Each book must be an object';
    }
    if (hasDangerousKeys(b)) return 'Invalid book fields';
    if (b.title !== undefined && typeof b.title !== 'string') return 'Invalid book title';
    if (b.author !== undefined && typeof b.author !== 'string') return 'Invalid book author';
    if (b.myRating !== undefined && typeof b.myRating !== 'number') return 'Invalid book rating';
    if (b.pages !== undefined && typeof b.pages !== 'number') return 'Invalid page count';
  }
  return null;
}

// A7: validate the to-read pile items (same rules as books, plus a shelf
// string limited to the two known values).
function validateShelfItems(items) {
  if (!Array.isArray(items)) {
    return 'toRead must be an array';
  }
  if (items.length > MAX_BOOKS) {
    return `Too many to-read items (max ${MAX_BOOKS})`;
  }
  for (const item of items) {
    if (item === null || typeof item !== 'object' || Array.isArray(item)) {
      return 'Each to-read item must be an object';
    }
    if (hasDangerousKeys(item)) return 'Invalid to-read fields';
    if (item.title !== undefined && typeof item.title !== 'string') return 'Invalid title';
    if (item.author !== undefined && typeof item.author !== 'string') return 'Invalid author';
    if (item.pages !== undefined && typeof item.pages !== 'number') return 'Invalid page count';
    if (item.shelf !== undefined && !['to-read', 'currently-reading'].includes(item.shelf)) {
      return 'Invalid shelf';
    }
  }
  return null;
}

// The stats payload must be a plain object (A2-6); anything else is rejected.
function validateStats(stats) {
  if (stats === undefined) return null;
  if (stats === null || typeof stats !== 'object' || Array.isArray(stats)) {
    return 'stats must be an object';
  }
  if (hasDangerousKeys(stats)) return 'Invalid stats fields';
  return null;
}

// Configure multer for file uploads — parse in memory, never write to disk.
const uploadSingle = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 }, // 5 MB cap
  fileFilter: (_req, file, cb) => {
    const ok = file.mimetype === 'text/csv' ||
                file.mimetype === 'application/vnd.ms-excel' ||
                path.extname(file.originalname).toLowerCase() === '.csv';
    if (ok) return cb(null, true);
    cb(new Error('Only CSV files are allowed'));
  }
}).single('file');

// Rate limit uploads: 10 per 15 minutes per IP (honours `trust proxy`).
const uploadLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many uploads from this IP. Please try again later.' }
});

// API endpoint for uploading Goodreads CSV. The file is parsed from memory and
// never stored on disk. Parsed books are persisted only for a signed-in user,
// keyed by user id.
router.post('/api/upload', uploadLimiter, (req, res) => {
  uploadSingle(req, res, async (multerErr) => {
    try {
      if (multerErr) {
        logger.warn('Multer error during file upload', { message: multerErr.message });
        return res.status(400).json({ error: 'File upload failed. ' + multerErr.message });
      }
      if (!req.file || !req.file.buffer) {
        logger.warn('No file uploaded in /api/upload');
        return res.status(400).json({ error: 'No file uploaded' });
      }

      try {
        // A7: the full parse also returns the to-read pile.
        const parsed = await parseGoodreadsFull(req.file.buffer);
        if (!parsed || !Array.isArray(parsed.books)) {
          logger.error('Failed to parse books data from CSV');
          throw new Error('Failed to parse books data');
        }
        const books = parsed.books;
        const toRead = Array.isArray(parsed.toRead) ? parsed.toRead : [];

        const stats = generateStats(books);

        if (req.session?.userId) {
          await User.updateOne(
            { _id: req.session.userId },
            { $set: { 'readingData.books': books, 'readingData.stats': stats, 'readingData.toRead': toRead } }
          ).exec();
          logger.info('User data updated after CSV upload', { userId: String(req.session.userId), booksCount: books.length });
        } else {
          logger.info('Guest CSV parsed in memory', { booksCount: books.length });
        }

        return res.json({ data: { books, stats, toRead } });
      } catch (parseError) {
        logger.warn('Error parsing CSV', { message: parseError.message });
        // Surface the row-cap (A2-7) and header-check (A8) messages; they are
        // built from fixed strings and column names, never from cell data.
        // Everything else stays generic.
        const m = parseError.message || '';
        const msg = /too many rows/i.test(m) || m.startsWith(NOT_GOODREADS)
          ? parseError.message
          : 'Failed to parse CSV file. Please ensure it is a valid Goodreads export.';
        return res.status(400).json({ error: msg });
      }
    } catch (err) {
      logger.error('Upload processing error', { message: err.message });
      return res.status(400).json({
        error: err.message?.includes('CSV') ?
          'Invalid CSV format. Please upload a valid Goodreads export.' :
          'Failed to process file. Please try again.'
      });
    }
  });
});

router.get('/api/user/data', async (req, res) => {
  try {
    if (!req.session.userId) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const user = await User.findById(req.session.userId);
    if (!user) {
      logger.warn('User data requested but user not found in DB', { sessionUserId: String(req.session.userId) });
      return res.status(404).json({ error: 'User not found' });
    }

    // Mongoose's inferred type for the nested readingData object is imprecise;
    // cast once instead of at every access.
    const rd = /** @type {any} */ (user).readingData;
    res.json({
      readingData: rd.books || [],
      // A7: 1.3.1 documents have no toRead — default to [] (no data dropped).
      toRead: Array.isArray(rd.toRead) ? rd.toRead : [],
      stats: rd.stats || {},
      goals: rd.goals || { yearly: 52, monthly: 4 }
    });
  } catch (err) {
    logger.error('GET /api/user/data error:', { error: err, userId: req.session.userId });
    res.status(500).json({ error: 'Failed to fetch user data' });
  }
});

router.post('/api/user/data', async (req, res) => {
  try {
    if (!req.session.userId) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    // Validate the book array before touching the database (RH-10, A2-6).
    const { readingData, toRead, stats, goalProgress } = req.body;
    if (readingData !== undefined) {
      const validationError = validateBooks(readingData);
      if (validationError) {
        return res.status(400).json({ error: validationError });
      }
    }
    // A7: the to-read pile gets the same validation (array of plain objects
    // with the expected fields and no dangerous keys).
    if (toRead !== undefined) {
      const toReadError = validateShelfItems(toRead);
      if (toReadError) {
        return res.status(400).json({ error: toReadError });
      }
    }
    const statsError = validateStats(stats);
    if (statsError) {
      return res.status(400).json({ error: statsError });
    }

    const user = await User.findById(req.session.userId);
    if (!user) {
      logger.warn('Attempt to post user data but user not found in DB', { sessionUserId: String(req.session.userId) });
      return res.status(404).json({ error: 'User not found' });
    }

    const rd = /** @type {any} */ (user).readingData;
    if (Array.isArray(readingData)) {
      rd.books = readingData;
    }
    if (Array.isArray(toRead)) {
      rd.toRead = toRead;
    }
    if (stats) {
      rd.stats = stats;
    }
    if (goalProgress?.yearly?.target) {
      rd.goals.yearly = goalProgress.yearly.target;
    }
    if (goalProgress?.monthly?.target) {
      rd.goals.monthly = goalProgress.monthly.target;
    }

    await user.save();
    logger.info('User data saved successfully', { userId: req.session.userId });
    res.json({ success: true });
  } catch (err) {
    logger.error('POST /api/user/data error:', { error: err, userId: req.session.userId });
    res.status(500).json({ error: 'Failed to save user data' });
  }
});

router.delete('/api/user/data', async (req, res) => {
  try {
    if (!req.session.userId) {
      return res.status(401).json({ error: 'Unauthorized' });
    }
    const user = await User.findById(req.session.userId);
    if (!user) {
      logger.warn('Attempt to delete user data but user not found in DB', { sessionUserId: req.session.userId });
      return res.status(404).json({ error: 'User not found' });
    }
    /** @type {any} */ (user).readingData = {
      books: [],
      toRead: [],
      stats: {},
      goals: { yearly: 52, monthly: 4 }
    };
    await user.save();
    logger.info('User data deleted successfully', { userId: req.session.userId });
    res.json({ success: true });
  } catch (err) {
    logger.error('DELETE /api/user/data error:', { error: err, userId: req.session.userId });
    res.status(500).json({ error: 'Failed to delete user data' });
  }
});

module.exports = router;
