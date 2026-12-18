/**
 * Authentication Context
 *
 * Manages Firebase Auth session persistence, loads the user's Firestore profile
 * and role (customer, dealer, or admin), and provides role-based route resolution.
 */

import { onAuthStateChanged, type User } from "firebase/auth";
import { doc, onSnapshot } from "firebase/firestore";
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";

import {
  fetchUserProfileFromFirestore,
  logFirebaseOperationError,
  loginWithEmailAndPassword,
  logoutUserAccount,
  registerCustomerAccount,
  sendAccountPasswordReset,
  type RegisterCustomerInput,
  type UserProfile,
  type UserRole,
} from "../services/authService";
import {
  submitDealerApplication,
  type SubmitDealerApplicationInput,
} from "../services/dealerService";
import { auth, db, isFirebaseConfigured } from "../services/firebaseConfig";

export interface AuthFeedbackPopup {
  title: string;
  message: string;
  variant: "success" | "info";
}

interface AuthContextValue {
  currentUser: User | null;
  userProfile: UserProfile | null;
  userRole: UserRole | null;
  isAuthenticated: boolean;
  isAuthLoading: boolean;
  authFeedback: AuthFeedbackPopup | null;
  clearAuthFeedback: () => void;
  loginUser: (
    email: string,
    password: string,
    expectedRole?: "customer" | "dealer"
  ) => Promise<UserProfile>;
  registerCustomer: (input: RegisterCustomerInput) => Promise<UserProfile>;
  applyAsDealer: (input: SubmitDealerApplicationInput) => Promise<UserProfile>;
  logoutUser: () => Promise<void>;
  sendPasswordReset: (email: string) => Promise<void>;
  refreshUserProfile: () => Promise<UserProfile | null>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

/**
 * Returns the home route matching the user's role and dealer approval status.
 */
export function getDashboardRouteForProfile(profile: UserProfile | null): string {
  if (!profile) {
    return "/(tabs)";
  }

  if (profile.role === "dealer") {
    if (profile.dealerStatus === "approved") {
      return "/(dealer)/(tabs)";
    }
    if (profile.dealerStatus === "rejected") {
      return "/(dealer)/rejected";
    }
    return "/(dealer)/pending";
  }

  return "/(tabs)";
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [isAuthLoading, setIsAuthLoading] = useState(isFirebaseConfigured);
  const [authFeedback, setAuthFeedback] = useState<AuthFeedbackPopup | null>(null);

  const clearAuthFeedback = useCallback(() => {
    setAuthFeedback(null);
  }, []);

  // Prevents onAuthStateChanged from reading Firestore before registration finishes writing users/{uid}.
  const isAuthMutationInProgressRef = useRef(false);

  const loadProfileForUser = useCallback(
    async (
      firebaseUser: User | null,
      throwOnFirestoreError = false
    ): Promise<UserProfile | null> => {
      if (!firebaseUser) {
        setUserProfile(null);
        return null;
      }

      try {
        const firestoreProfile = await fetchUserProfileFromFirestore(
          firebaseUser.uid
        );

        if (firestoreProfile) {
          setUserProfile(firestoreProfile);
          return firestoreProfile;
        }

        // Only default to customer if the Auth account exists with no Firestore users/{uid} doc yet.
        const basicProfile: UserProfile = {
          uid: firebaseUser.uid,
          fullName: firebaseUser.displayName ?? "AquaPure Customer",
          email: firebaseUser.email ?? "",
          phone: "",
          role: "customer",
          dealerStatus: null,
        };
        setUserProfile(basicProfile);
        return basicProfile;
      } catch (error) {
        if (throwOnFirestoreError) {
          throw error;
        }
        console.warn("Failed to fetch user profile from Firestore:", error);
        setUserProfile(null);
        return null;
      }
    },
    []
  );

  useEffect(() => {
    if (!isFirebaseConfigured) {
      setIsAuthLoading(false);
      return;
    }

    // Restores persisted login state automatically on app restart.
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (isAuthMutationInProgressRef.current) {
        return;
      }

      setCurrentUser(firebaseUser);
      await loadProfileForUser(firebaseUser);
      setIsAuthLoading(false);
    });

    return () => unsubscribe();
  }, [loadProfileForUser]);

  // Keep signed-in user profile and role/dealer approval synchronized in real time.
  useEffect(() => {
    if (!isFirebaseConfigured || !currentUser) return;

    const unsubscribe = onSnapshot(
      doc(db, "users", currentUser.uid),
      () => {
        if (!isAuthMutationInProgressRef.current) {
          loadProfileForUser(currentUser);
        }
      },
      () => {
        // Ignore transient permission errors during sign-out transitions.
      }
    );

    return () => unsubscribe();
  }, [currentUser, loadProfileForUser]);

  async function loginUser(
    email: string,
    password: string,
    expectedRole?: "customer" | "dealer"
  ): Promise<UserProfile> {
    isAuthMutationInProgressRef.current = true;
    try {
      const loggedInUser = await loginWithEmailAndPassword(email, password);
      try {
        const profile = await loadProfileForUser(loggedInUser, true);

        if (!profile) {
          throw new Error("Could not load user profile from Firestore.");
        }

        if (expectedRole && profile.role !== expectedRole) {
          throw new Error(
            profile.role === "dealer"
              ? "This account is registered as a Dealer. Please use Dealer Login."
              : "This account is a Customer account. Please use Customer Login."
          );
        }

        setCurrentUser(loggedInUser);

        setAuthFeedback({
          title: "Signed In Successfully",
          message: `Welcome back, ${profile.fullName}!`,
          variant: "success",
        });

        return profile;
      } catch (profileError) {
        // Keep Auth and profile state consistent if Firestore denies reading users/{uid}.
        logFirebaseOperationError("Login Profile Fetch", profileError);
        try {
          await logoutUserAccount();
        } catch {
          // Ignore cleanup sign-out error.
        }
        setCurrentUser(null);
        setUserProfile(null);
        throw profileError;
      }
    } finally {
      isAuthMutationInProgressRef.current = false;
    }
  }

  async function registerCustomer(
    input: RegisterCustomerInput
  ): Promise<UserProfile> {
    isAuthMutationInProgressRef.current = true;
    try {
      const createdProfile = await registerCustomerAccount(input);
      setUserProfile(createdProfile);
      setCurrentUser(auth.currentUser);
      return createdProfile;
    } finally {
      isAuthMutationInProgressRef.current = false;
    }
  }

  async function applyAsDealer(
    input: SubmitDealerApplicationInput
  ): Promise<UserProfile> {
    isAuthMutationInProgressRef.current = true;
    try {
      const { profile } = await submitDealerApplication(input);
      setUserProfile(profile);
      setCurrentUser(auth.currentUser);
      return profile;
    } finally {
      isAuthMutationInProgressRef.current = false;
    }
  }

  async function logoutUser(): Promise<void> {
    isAuthMutationInProgressRef.current = true;
    try {
      await logoutUserAccount();
      setCurrentUser(null);
      setUserProfile(null);
      setAuthFeedback({
        title: "Logged Out Successfully",
        message: "You have been signed out of AquaPure.",
        variant: "info",
      });
    } finally {
      isAuthMutationInProgressRef.current = false;
    }
  }

  async function sendPasswordReset(email: string): Promise<void> {
    await sendAccountPasswordReset(email);
  }

  async function refreshUserProfile(): Promise<UserProfile | null> {
    return loadProfileForUser(auth.currentUser ?? currentUser);
  }

  return (
    <AuthContext.Provider
      value={{
        currentUser,
        userProfile,
        userRole: userProfile?.role ?? null,
        isAuthenticated: Boolean(currentUser),
        isAuthLoading,
        authFeedback,
        clearAuthFeedback,
        loginUser,
        registerCustomer,
        applyAsDealer,
        logoutUser,
        sendPasswordReset,
        refreshUserProfile,
      }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used inside an AuthProvider");
  }
  return context;
}
