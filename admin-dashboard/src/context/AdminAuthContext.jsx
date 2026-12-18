/**
 * Admin Authentication Context
 *
 * Restores and guards the admin session across routes, ensuring only users
 * with Firestore `role === "admin"` can access dashboard pages.
 */

import { onAuthStateChanged, signOut } from "firebase/auth";
import React, { createContext, useContext, useEffect, useState } from "react";

import {
  fetchVerifiedAdminProfile,
  loginAdminWithEmailAndPassword,
  logoutAdminAccount,
} from "../services/adminAuthService";
import { auth, isFirebaseConfigured } from "../services/firebaseConfig";

const AdminAuthContext = createContext(null);

export function AdminAuthProvider({ children }) {
  const [adminUser, setAdminUser] = useState(null);
  const [isLoadingAuth, setIsLoadingAuth] = useState(isFirebaseConfigured);

  useEffect(() => {
    if (!isFirebaseConfigured || !auth) {
      setIsLoadingAuth(false);
      return;
    }

    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (!firebaseUser) {
        setAdminUser(null);
        setIsLoadingAuth(false);
        return;
      }

      try {
        const verifiedProfile = await fetchVerifiedAdminProfile(
          firebaseUser.uid
        );
        if (!verifiedProfile) {
          await signOut(auth);
          setAdminUser(null);
        } else {
          setAdminUser(verifiedProfile);
        }
      } catch (error) {
        console.warn("Admin verification error:", error);
        setAdminUser(null);
      } finally {
        setIsLoadingAuth(false);
      }
    });

    return () => unsubscribe();
  }, []);

  async function loginAdmin(email, password) {
    const verified = await loginAdminWithEmailAndPassword(email, password);
    setAdminUser(verified);
    return verified;
  }

  async function logoutAdmin() {
    await logoutAdminAccount();
    setAdminUser(null);
  }

  return (
    <AdminAuthContext.Provider
      value={{
        adminUser,
        isAdminAuthenticated: Boolean(adminUser),
        isLoadingAuth,
        loginAdmin,
        logoutAdmin,
      }}>
      {children}
    </AdminAuthContext.Provider>
  );
}

export function useAdminAuth() {
  const context = useContext(AdminAuthContext);
  if (!context) {
    throw new Error("useAdminAuth must be used inside AdminAuthProvider");
  }
  return context;
}
