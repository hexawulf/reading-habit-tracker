// client/src/firebase.js
//
// Firebase web config, resolved at RUNTIME first (A3): the client fetches
// /config.json from the server (served from the FIREBASE_WEB_* environment
// variables) so a CI-built release can be deployed without rebuilding the
// client. The old build-time REACT_APP_FIREBASE_* values (Vite envPrefix
// allows both VITE_ and REACT_APP_) remain as a fallback, so the current
// production deploy — which bakes client/.env at build time — cannot break.
// The web config is public by design; never commit real values here.
import { initializeApp, getApps, getApp } from "@firebase/app";
import { getAuth } from "@firebase/auth";

const CONFIG_KEYS = [
  "apiKey",
  "authDomain",
  "projectId",
  "storageBucket",
  "messagingSenderId",
  "appId",
];

// Build-time fallback (kept for the existing deploy).
const buildTimeConfig = {
  apiKey: import.meta.env.REACT_APP_FIREBASE_API_KEY,
  authDomain: import.meta.env.REACT_APP_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.REACT_APP_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.REACT_APP_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.REACT_APP_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.REACT_APP_FIREBASE_APP_ID,
};

let app;
let authInstance;
let readyPromise;

async function initFirebaseClient() {
  const config = { ...buildTimeConfig };
  // Runtime config from the server wins for every key it provides.
  try {
    const res = await fetch("/config.json", { cache: "no-cache" });
    if (res.ok) {
      const runtime = await res.json();
      if (runtime && typeof runtime === "object") {
        for (const key of CONFIG_KEYS) {
          if (runtime[key]) config[key] = runtime[key];
        }
      }
    }
  } catch {
    // Older server or offline: keep the build-time config.
  }
  app = getApps().length ? getApp() : initializeApp(config);
  authInstance = getAuth(app);
  return authInstance;
}

// Resolves once the Firebase app is initialized. Call before using auth.
export function firebaseReady() {
  if (!readyPromise) readyPromise = initFirebaseClient();
  return readyPromise;
}

// The initialized Auth instance; only valid after firebaseReady() resolves.
export function getAuthInstance() {
  return authInstance;
}
