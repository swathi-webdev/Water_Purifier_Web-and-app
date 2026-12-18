/**
 * Admin Authentication Service
 *
 * Signs in with Firebase Email/Password Auth and strictly verifies
 * `users/{uid}.role === "admin"` in Cloud Firestore before granting access.
 */

import { signInWithEmailAndPassword, signOut } from "firebase/auth";
import { doc, getDoc } from "firebase/firestore";

import { auth, db, isFirebaseConfigured, missingFirebaseKeys } from "./firebaseConfig";

/**
 * Inspects `users/{uid}` in Cloud Firestore and returns either the verified
 * admin profile or a specific diagnostic reason why access was denied.
 */
async function inspectAdminProfile(uid) {
  if (!isFirebaseConfigured || !db || !uid) {
    return { profile: null, reason: "Firebase is not configured." };
  }

  const userSnap = await getDoc(doc(db, "users", uid));
  if (!userSnap.exists()) {
    return {
      profile: null,
      reason: `Access denied. No Firestore document found at users/${uid}. Create document users/${uid} with field role="admin".`,
    };
  }

  const userData = userSnap.data();
  if (userData.role !== "admin") {
    const currentRole = userData.role === undefined ? "(missing)" : String(userData.role);
    return {
      profile: null,
      reason: `Access denied. Firestore users/${uid} has role="${currentRole}", expected role="admin".`,
    };
  }

  return {
    profile: {
      uid,
      fullName: String(userData.fullName ?? userData.name ?? "AquaPure Admin"),
      email: String(userData.email ?? ""),
      role: "admin",
    },
    reason: "",
  };
}

/**
 * Verifies that a Firebase user has an admin profile document in `users/{uid}`.
 */
export async function fetchVerifiedAdminProfile(uid) {
  const { profile } = await inspectAdminProfile(uid);
  return profile;
}

/**
 * Logs in an administrator and rejects non-admin accounts cleanly.
 */
export async function loginAdminWithEmailAndPassword(email, password) {
  if (!isFirebaseConfigured) {
    throw new Error(
      `Missing Firebase .env values: ${missingFirebaseKeys.join(", ")}`
    );
  }

  const credential = await signInWithEmailAndPassword(
    auth,
    email.trim(),
    password
  );

  const { profile, reason } = await inspectAdminProfile(credential.user.uid);
  if (!profile) {
    // Sign out immediately so customers/dealers cannot hold an admin session.
    await signOut(auth);
    throw new Error(reason);
  }

  return profile;
}

/**
 * Signs out the active admin user.
 */
export async function logoutAdminAccount() {
  if (!isFirebaseConfigured) return;
  await signOut(auth);
}
