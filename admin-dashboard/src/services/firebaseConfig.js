/**
 * Firebase Web SDK Initialization for AquaPure Admin Dashboard
 *
 * Reads all configuration values from admin-dashboard/.env via Vite's
 * import.meta.env.VITE_FIREBASE_* variables (never hardcoded).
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

// Initialize Firebase App only once across Vite HMR reloads.
export const firebaseApp =
  getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);

export const auth = getAuth(firebaseApp);
export const db = getFirestore(firebaseApp);

/**
 * Returns a separate Auth instance backed by a secondary Firebase App so admins
 * can create new dealer accounts without signing out their own Admin session.
 */
export function getSecondaryAuth() {
  const secondaryAppName = "adminUserCreator";
  const existing = getApps().find((app) => app.name === secondaryAppName);
  const secondaryApp = existing ?? initializeApp(firebaseConfig, secondaryAppName);
  return getAuth(secondaryApp);
}
