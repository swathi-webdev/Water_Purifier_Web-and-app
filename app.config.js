/**
 * Dynamic Expo Configuration
 *
 * Keeps all settings from app.json and passes the public EXPO_PUBLIC_FIREBASE_*
 * values loaded from the root .env file into expoConfig.extra.firebase as a
 * reliable fallback alongside process.env in Expo Go.
 */

module.exports = ({ config }) => ({
  ...config,
  extra: {
    ...(config.extra || {}),
    firebase: {
      apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY?.trim() || "",
      authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN?.trim() || "",
      projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID?.trim() || "",
      storageBucket: process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET?.trim() || "",
      messagingSenderId:
        process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID?.trim() || "",
      appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID?.trim() || "",
    },
  },
});
