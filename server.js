// Load .env when present, using Node's built-in loader (same semantics as the
// dotenv package: existing environment variables win, a missing file is fine).
// This replaces the dotenv dependency on Node >= 22.
try {
  process.loadEnvFile();
} catch (err) {
  if (err.code !== 'ENOENT') throw err;
}
const logger = require('./src/logger');
const { assertSafeTestMongoUri, assertSessionSecret } = require('./src/safety');

const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');
const session = require('express-session');
// connect-mongo v6 is ESM-first: the store class is a named export.
const { MongoStore } = require('connect-mongo');
// helmet v8 ships ESM-style types; at runtime the CJS export is callable.
const helmet = /** @type {any} */ (require('helmet'));
const { initializeApp, cert, getApps } = require('firebase-admin/app');
const path = require('path');

const authRoutes = require('./src/routes/auth');
const dataRoutes = require('./src/routes/data');
const { corsOrigin } = require('./src/cors-origin');
const { originCheck } = require('./src/middleware/originCheck');

logger.info('✅ Winston logger initialized – startup check');


// Initialize Firebase Admin. Pulled into a function so importing this module
// for tests does not require real credentials or call process.exit.
function initFirebase() {
  if (getApps().length) return;
  // Raw service-account JSON keys use snake_case; firebase-admin accepts them
  // at runtime but its ServiceAccount type is camelCase, so cast at the call.
  const serviceAccount = {
    type: process.env.FIREBASE_TYPE,
    project_id: process.env.FIREBASE_PROJECT_ID,
    private_key_id: process.env.FIREBASE_PRIVATE_KEY_ID,
    private_key: process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, '\n'),
    client_email: process.env.FIREBASE_CLIENT_EMAIL,
    client_id: process.env.FIREBASE_CLIENT_ID,
    auth_uri: process.env.FIREBASE_AUTH_URI,
    token_uri: process.env.FIREBASE_TOKEN_URI,
    auth_provider_x509_cert_url: process.env.FIREBASE_AUTH_PROVIDER_X509_CERT_URL,
    client_x509_cert_url: process.env.FIREBASE_CLIENT_X509_CERT_URL
  };

  initializeApp({
    credential: cert(/** @type {any} */ (serviceAccount))
  });
  logger.info('Firebase Admin initialized successfully');
}

// Connect to MongoDB. Also pulled into a function; tests inject an in-memory
// database and never read MONGO_URI from .env.
let resolveClient;
const clientPromise = new Promise((resolve) => { resolveClient = resolve; });

async function connectMongo(uri) {
  const mongoURI = uri || process.env.MONGO_URI;
  if (!mongoURI) {
    throw new Error('MONGO_URI environment variable is not set');
  }
  // Tests (Jest workers or NODE_ENV=test) may only connect to a loopback URI.
  if (process.env.NODE_ENV === 'test' || process.env.JEST_WORKER_ID) {
    assertSafeTestMongoUri(mongoURI);
  }
  mongoose.set('strictQuery', false);
  await mongoose.connect(mongoURI, {
    retryWrites: true,
    serverSelectionTimeoutMS: 5000
  });
  resolveClient(mongoose.connection.getClient());
  // Wait for connect-mongo to finish opening the sessions collection and
  // creating its TTL index before returning, so fast test suites cannot
  // disconnect mongoose while createIndex() is still in flight.
  await sessionStore.collectionP;
  logger.info('Connected to MongoDB');
}

const app = express();

// Behind nginx (production), trust the first proxy so secure cookies work and
// express-rate-limit / req.ip see the real client address.
app.set('trust proxy', 1);
app.disable('x-powered-by');

// Security headers (RH-12). The CSP allows the Firebase Google sign-in popup
// (apis.google.com, accounts.google.com, the Firebase auth domain) and the
// XHR/WebSocket endpoints the Firebase SDK uses.
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'", 'https://apis.google.com', 'https://www.gstatic.com'],
      connectSrc: ["'self'", 'https://*.googleapis.com', 'https://securetoken.googleapis.com', 'https://identitytoolkit.googleapis.com'],
      frameSrc: ["'self'", 'https://*.firebaseapp.com', 'https://accounts.google.com'],
      imgSrc: ["'self'", 'data:', 'https:'],
      styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
      fontSrc: ["'self'", 'https://fonts.gstatic.com'],
      objectSrc: ["'none'"],
    },
  },
  // Let the Google popup communicate back to the opener.
  crossOriginOpenerPolicy: { policy: 'same-origin-allow-popups' },
}));

// Middleware. CORS fails closed in production without CLIENT_URL (A2-2), and
// state-changing cross-origin requests are rejected (A2-3).
app.use(cors({
  origin: corsOrigin(),
  credentials: true
}));
app.use(originCheck);
app.use(express.json({ limit: '2mb' }));
const sessionStore = MongoStore.create({
  // Reuse the mongoose connection so tests and production share one client.
  clientPromise,
  ttl: 14 * 24 * 60 * 60 // Session TTL of 14 days
});

assertSessionSecret();
app.use(session({
  secret: process.env.SESSION_SECRET,
  resave: false,
  saveUninitialized: false,
  store: sessionStore,
  cookie: {
    secure: process.env.NODE_ENV === 'production',
    httpOnly: true,
    sameSite: 'lax',
    maxAge: 1000 * 60 * 60 * 24 * 7 // 1 week
  }
}));

// Application routes (mounted at the app root so /api/* paths are unchanged).
// Auth: /api/auth/{register,login,google,status,logout}
// Data: /api/upload, /api/user/data (GET/POST/DELETE)
app.use(authRoutes);
app.use(dataRoutes);

// Reading statistics come from the shared module (RH-09), so the server and
// client agree on the numbers.

// Health check endpoint (must come before static files)
app.get('/healthz', (req, res) => {
  res.status(200).json({ ok: true, timestamp: new Date().toISOString() });
});

// A3 (release workflow): runtime Firebase WEB config. The client fetches
// /config.json at start-up, so a CI-built release deploys as-is without
// rebuilding the client. The web config is public by design (it ships in
// every browser anyway); real values live only in the server environment,
// never in the repo. Only set variables are returned; an empty object makes
// the client fall back to its build-time config, so the current deploy keeps
// working unchanged. connectSrc 'self' already allows this fetch.
app.get('/config.json', (_req, res) => {
  const web = {
    apiKey: process.env.FIREBASE_WEB_API_KEY,
    authDomain: process.env.FIREBASE_WEB_AUTH_DOMAIN,
    projectId: process.env.FIREBASE_WEB_PROJECT_ID,
    storageBucket: process.env.FIREBASE_WEB_STORAGE_BUCKET,
    messagingSenderId: process.env.FIREBASE_WEB_MESSAGING_SENDER_ID,
    appId: process.env.FIREBASE_WEB_APP_ID
  };
  const out = {};
  for (const [key, value] of Object.entries(web)) {
    if (value) out[key] = value;
  }
  res.setHeader('Cache-Control', 'no-cache');
  res.json(out);
});

// Serve static files from the client build directory.
// RH-11: hashed assets under /assets/ (Vite's output dir) are immutable and
// cached for a year; everything else (the HTML shell) is no-cache so a deploy
// is picked up.
const staticDir = path.join(__dirname, 'client', 'build');
app.use(express.static(staticDir, {
  etag: true,
  setHeaders: (res, filePath) => {
    const rel = path.relative(staticDir, filePath);
    if (rel.startsWith('assets' + path.sep)) {
      res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    } else {
      res.setHeader('Cache-Control', 'no-cache');
    }
  }
}));

// A missing file under /assets/ must 404, not fall through to the SPA shell
// (otherwise a stale cached shell points at bundles that no longer exist).
// Express 5 (path-to-regexp v8) needs a named wildcard instead of '*'.
app.get('/assets/*splat', (req, res) => {
  res.status(404).json({ error: 'Not found' });
});

// Crawl files are the static robots.txt, sitemap.xml and llms.txt from the Vite build
// (client/public, copied into client/build). express.static serves them when
// they exist. If they are missing, answer 404 as plain text — never the SPA
// shell. A 200 HTML body at these paths is what Search Console treats as a
// broken robots file or sitemap.
app.get(['/robots.txt', '/sitemap.xml', '/llms.txt'], (req, res) => {
  res.status(404).type('text/plain').send('Not found');
});

// SPA fallback: send index.html (no-cache) for non-API routes.
// Express 5 (path-to-regexp v8): '*' is no longer a valid wildcard.
app.get('/*splat', (req, res) => {
  if (req.path.startsWith('/api/')) {
    return res.status(404).json({ error: 'API endpoint not found' });
  }
  res.setHeader('Cache-Control', 'no-cache');
  res.sendFile(path.join(staticDir, 'index.html'));
});

// Global error handler — must be registered before listen()
function errorHandler(err, req, res, _next) {
  const status = err.status || err.statusCode || 500;
  // 4xx errors are client/scanner noise — log at warn to keep error logs meaningful
  if (status >= 400 && status < 500) {
    logger.warn('Client error:', { status, url: req.originalUrl, message: err.message, ip: req.ip });
  } else {
    logger.error('Unhandled server error:', {
      error: { message: err.message, stack: err.stack },
      url: req.originalUrl,
      method: req.method,
      ip: req.ip
    });
  }
  // Never leak internal error messages (mongoose/multer internals) on 5xx (A2-5).
  const body = status >= 500
    ? 'Unexpected server error. Please try again later.'
    : (err.message || 'Unexpected server error. Please try again later.');
  res.status(status).json({ error: body });
}
app.use(errorHandler);

const PORT = process.env.PORT || 5003;
const HOST = process.env.HOST || '127.0.0.1';

// Boot sequence: init Firebase, connect Mongo, then listen. Kept out of module
// import so tests can require the app without credentials or a live database.
async function start() {
  // Fail fast on missing required secrets/config (RH-12).
  if (!process.env.SESSION_SECRET) {
    logger.error('SESSION_SECRET is not set');
    process.exit(1);
  }
  if (!process.env.MONGO_URI) {
    logger.error('MONGO_URI is not set');
    process.exit(1);
  }
  try {
    initFirebase();
  } catch (error) {
    logger.error('Error initializing Firebase Admin:', { error });
    process.exit(1);
  }
  try {
    await connectMongo();
  } catch (err) {
    logger.error('MongoDB connection error:', { error: err });
    process.exit(1);
  }
  return app.listen(PORT, HOST, () => {
    logger.info(`Server running on port ${PORT}`);
  });
}

if (require.main === module) {
  start();
}

module.exports = app; // For testing purposes
module.exports.errorHandler = errorHandler; // unit-tested directly (A2-5)
module.exports.start = start;
module.exports.initFirebase = initFirebase;
module.exports.connectMongo = connectMongo;
module.exports.sessionStore = sessionStore;
