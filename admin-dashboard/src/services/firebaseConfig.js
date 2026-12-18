/**
 * Firebase Web SDK Initialization for AquaPure Admin Dashboard
 *
 * Reads all configuration values from admin-dashboard/.env or Vercel
 * Environment Variables via Vite's import.meta.env.VITE_FIREBASE_* variables.
 * Safely defers Firebase initialization when keys are missing so the UI can
 * render a helpful configuration notice instead of crashing to a blank screen.
 */

import { getApp, getApps, initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY?.trim() ?? "",
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN?.trim() ?? "",
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID?.trim() ?? "",
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET?.trim() ?? "",
  messagingSenderId:
    import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID?.trim() ?? "",
  appId: import.meta.env.VITE_FIREBASE_APP_ID?.trim() ?? "",
};

export const missingFirebaseKeys = Object.entries(firebaseConfig)
  .filter(([, value]) => !value || value.startsWith("your_"))
  .map(([key]) => key);

export const isFirebaseConfigured = missingFirebaseKeys.length === 0;

let firebaseApp = null;
let auth = null;
let db = null;

if (isFirebaseConfigured) {
  try {
    firebaseApp =
      getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
    auth = getAuth(firebaseApp);
    db = getFirestore(firebaseApp);
  } catch (initError) {
    console.error("Failed to initialize Firebase in Admin Dashboard:", initError);
    firebaseApp = null;
    auth = null;
    db = null;
  }
}

export { firebaseApp, auth, db };

/**
 * Returns a separate Auth instance backed by a secondary Firebase App so admins
 * can create new dealer accounts without signing out their own Admin session.
 */
export function getSecondaryAuth() {
  if (!isFirebaseConfigured) {
    throw new Error(
      "Firebase is not configured. Add VITE_FIREBASE_* environment variables."
    );
  }
  const secondaryAppName = "adminUserCreator";
  const existing = getApps().find((app) => app.name === secondaryAppName);
  const secondaryApp =
    existing ?? initializeApp(firebaseConfig, secondaryAppName);
  return getAuth(secondaryApp);
}
