/**
 * Reusable Firebase Configuration & Persistent Auth Setup
 *
 * Reads all Firebase Web App configuration from the root `.env` file via
 * Expo's `EXPO_PUBLIC_FIREBASE_*` environment variables (never hardcoded).
 * Ensures Firebase App, Firebase Authentication (with AsyncStorage persistence),
 * and Cloud Firestore are initialized only once across the application.
 */

import ReactNativeAsyncStorage from "@react-native-async-storage/async-storage";
import Constants from "expo-constants";
import { getApp, getApps, initializeApp, type FirebaseApp } from "firebase/app";
import * as FirebaseAuthModule from "firebase/auth";
import {
  getAuth,
  initializeAuth,
  type Auth,
  type Persistence,
} from "firebase/auth";
import {
  getFirestore,
  initializeFirestore,
  type Firestore,
} from "firebase/firestore";
import { Platform } from "react-native";

// Fallback config injected by app.config.js into expoConfig.extra.firebase.
const extraFirebaseConfig =
  (
    Constants.expoConfig?.extra as
      | { firebase?: Record<string, string | undefined> }
      | undefined
  )?.firebase ?? {};

const firebaseConfig = {
  apiKey:
    process.env.EXPO_PUBLIC_FIREBASE_API_KEY?.trim() ||
    extraFirebaseConfig.apiKey?.trim() ||
    "",
  authDomain:
    process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN?.trim() ||
    extraFirebaseConfig.authDomain?.trim() ||
    "",
  projectId:
    process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID?.trim() ||
    extraFirebaseConfig.projectId?.trim() ||
    "",
  storageBucket:
    process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET?.trim() ||
    extraFirebaseConfig.storageBucket?.trim() ||
    "",
  messagingSenderId:
    process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID?.trim() ||
    extraFirebaseConfig.messagingSenderId?.trim() ||
    "",
  appId:
    process.env.EXPO_PUBLIC_FIREBASE_APP_ID?.trim() ||
    extraFirebaseConfig.appId?.trim() ||
    "",
};

// Check that every required EXPO_PUBLIC_FIREBASE_* value is present and not a placeholder.
const requiredConfigEntries = Object.entries(firebaseConfig);
export const missingFirebaseEnvKeys = requiredConfigEntries
  .filter(
    ([, value]) =>
      !value || value.startsWith("YOUR_") || value.startsWith("your_")
  )
  .map(([key]) => key);

export const isFirebaseConfigured = missingFirebaseEnvKeys.length === 0;

export const firebaseConfigError = isFirebaseConfigured
  ? null
  : `Missing or placeholder Firebase .env values: ${missingFirebaseEnvKeys.join(", ")}. Check your root .env file and restart Expo with -c.`;

if (!isFirebaseConfigured) {
  console.error(
    "[AquaPure Firebase] Configuration incomplete. Missing keys:",
    missingFirebaseEnvKeys.join(", ")
  );
}

// Initialize Firebase App only once (safe across Fast Refresh reloads).
export const firebaseApp: FirebaseApp =
  getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);

if (isFirebaseConfigured) {
  console.log(
    `[AquaPure Firebase] Connected app -> projectId: ${firebaseApp.options.projectId}`
  );
}

let cachedAuthInstance: Auth | null = null;

function getOrInitializePersistentAuth(appInstance: FirebaseApp): Auth {
  if (cachedAuthInstance) {
    return cachedAuthInstance;
  }

  // React Native's firebase/auth bundle exports getReactNativePersistence at runtime.
  const getReactNativePersistence = (
    FirebaseAuthModule as unknown as {
      getReactNativePersistence?: (
        storage: typeof ReactNativeAsyncStorage
      ) => Persistence;
    }
  ).getReactNativePersistence;

  if (typeof getReactNativePersistence === "function") {
    try {
      cachedAuthInstance = initializeAuth(appInstance, {
        persistence: getReactNativePersistence(ReactNativeAsyncStorage),
      });
      return cachedAuthInstance;
    } catch (authError) {
      // Auth was already initialized for this app instance; reuse it safely.
      console.warn(
        "[AquaPure Firebase] Reusing existing Auth instance:",
        authError instanceof Error ? authError.message : authError
      );
      cachedAuthInstance = getAuth(appInstance);
      return cachedAuthInstance;
    }
  }

  cachedAuthInstance = getAuth(appInstance);
  return cachedAuthInstance;
}

let cachedDbInstance: Firestore | null = null;

function getOrInitializeFirestore(appInstance: FirebaseApp): Firestore {
  if (cachedDbInstance) {
    return cachedDbInstance;
  }

  try {
    cachedDbInstance = initializeFirestore(
      appInstance,
      Platform.OS === "web" ? {} : { experimentalForceLongPolling: true }
    );
    return cachedDbInstance;
  } catch (firestoreError) {
    console.warn(
      "[AquaPure Firebase] Reusing existing Firestore instance:",
      firestoreError instanceof Error ? firestoreError.message : firestoreError
    );
    cachedDbInstance = getFirestore(appInstance);
    return cachedDbInstance;
  }
}

export const auth: Auth = getOrInitializePersistentAuth(firebaseApp);
export const db: Firestore = getOrInitializeFirestore(firebaseApp);
export const configuredFirebaseProjectId = firebaseConfig.projectId;
export const configuredFirebaseApiKey = firebaseConfig.apiKey;
