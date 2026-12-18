/**
 * Firebase Authentication & User Profile Service
 *
 * Handles Email/Password customer registration, common login for customers and
 * dealers, password reset, logout, and fetching user roles from Firestore `users`.
 */

import {
  createUserWithEmailAndPassword,
  deleteUser,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
  type User,
} from "firebase/auth";
import { doc, getDoc, serverTimestamp, setDoc, updateDoc } from "firebase/firestore";
import { Platform } from "react-native";

import {
  auth,
  db,
  firebaseConfigError,
  isFirebaseConfigured,
} from "./firebaseConfig";
import {
  fetchFirestoreDocViaRest,
  isPermissionDeniedError,
  raceFirstSuccess,
  withFirestoreTimeout,
} from "./firestoreRestHelper";

export type UserRole = "customer" | "dealer" | "admin";
export type DealerApprovalStatus = "pending" | "approved" | "rejected" | null;

export interface UserProfile {
  uid: string;
  fullName: string;
  email: string;
  phone: string;
  role: UserRole;
  dealerStatus: DealerApprovalStatus;
  businessName?: string;
  gstNumber?: string;
  businessAddress?: string;
  addressLine?: string;
  city?: string;
  state?: string;
  pincode?: string;
}

export interface RegisterCustomerInput {
  fullName: string;
  email: string;
  phone: string;
  password: string;
}

export function ensureFirebaseConfigured() {
  if (!isFirebaseConfigured) {
    throw new Error(
      firebaseConfigError ??
        "Firebase is not configured yet. Please add your EXPO_PUBLIC_FIREBASE_* keys in .env."
    );
  }
}

/**
 * Extracts Firebase error code and message for clear debugging logs.
 */
export function logFirebaseOperationError(stage: string, error: unknown): void {
  const errorCode =
    typeof error === "object" && error !== null && "code" in error
      ? String((error as { code?: unknown }).code ?? "unknown")
      : "no-code";
  const errorMessage = error instanceof Error ? error.message : String(error);

  console.warn(
    `[AquaPure ${stage}] code=${errorCode} message=${errorMessage}`
  );
}

/**
 * Preserves Firebase error code while clarifying which service failed.
 */
export function createTypedServiceError(
  serviceName: "Firebase Auth" | "Cloud Firestore",
  detail: string,
  originalError: unknown
): Error & { code?: string } {
  const errorCode =
    typeof originalError === "object" &&
    originalError !== null &&
    "code" in originalError
      ? String((originalError as { code?: unknown }).code ?? "")
      : "";
  const rawMessage =
    originalError instanceof Error
      ? originalError.message
      : String(originalError ?? "");

  const taggedError = new Error(
    `${serviceName} (${errorCode || "error"}): ${detail || rawMessage}`
  ) as Error & { code?: string };

  if (errorCode) {
    taggedError.code = errorCode;
  }
  return taggedError;
}

/**
 * Cleans up a newly created Firebase Auth user if the subsequent Firestore
 * profile write fails, preventing trapped partial registrations.
 */
export async function rollbackPartialRegistration(firebaseUser: User): Promise<void> {
  try {
    await deleteUser(firebaseUser);
    console.warn(
      `[AquaPure Auth] Rolled back incomplete Auth user uid=${firebaseUser.uid} after Firestore failure.`
    );
  } catch {
    try {
      await signOut(auth);
    } catch {
      // Ignore cleanup sign-out failure.
    }
  }
}

/**
 * Registers a new Customer in Firebase Authentication and stores their
 * profile in Firestore `users/{uid}` with role = "customer".
 */
export async function registerCustomerAccount(
  input: RegisterCustomerInput
): Promise<UserProfile> {
  ensureFirebaseConfigured();

  let firebaseUser: User;
  try {
    const userCredential = await createUserWithEmailAndPassword(
      auth,
      input.email.trim(),
      input.password
    );
    firebaseUser = userCredential.user;
    console.log(
      `[AquaPure Auth] Customer Auth account created uid=${firebaseUser.uid}`
    );
  } catch (authError) {
    logFirebaseOperationError("Auth Register", authError);
    throw authError;
  }

  const customerDocument = {
    uid: firebaseUser.uid,
    name: input.fullName.trim(),
    fullName: input.fullName.trim(),
    email: input.email.trim().toLowerCase(),
    phone: input.phone.trim(),
    role: "customer" as const,
    dealerStatus: null,
    createdAt: serverTimestamp(),
  };

  // Never store passwords in Firestore; store only non-sensitive profile data.
  try {
    await setDoc(doc(db, "users", firebaseUser.uid), customerDocument);
    await updateProfile(firebaseUser, {
      displayName: customerDocument.fullName,
    }).catch(() => undefined);
    console.log(
      `[AquaPure Firestore] Customer profile created at users/${firebaseUser.uid}`
    );
  } catch (firestoreError) {
    logFirebaseOperationError(
      `Firestore Write users/${firebaseUser.uid}`,
      firestoreError
    );
    await rollbackPartialRegistration(firebaseUser);
    throw createTypedServiceError(
      "Cloud Firestore",
      "Auth succeeded, but saving customer profile to Firestore failed.",
      firestoreError
    );
  }

  return {
    uid: customerDocument.uid,
    fullName: customerDocument.fullName,
    email: customerDocument.email,
    phone: customerDocument.phone,
    role: "customer",
    dealerStatus: null,
  };
}

/**
 * Common Sign In function for both customers and dealers using Firebase Auth.
 */
export async function loginWithEmailAndPassword(
  email: string,
  password: string
): Promise<User> {
  ensureFirebaseConfigured();

  try {
    const userCredential = await signInWithEmailAndPassword(
      auth,
      email.trim(),
      password
    );
    console.log(
      `[AquaPure Auth] Sign-in succeeded uid=${userCredential.user.uid}`
    );
    return userCredential.user;
  } catch (authError) {
    logFirebaseOperationError("Auth SignIn", authError);
    throw authError;
  }
}

/**
 * Sends a Firebase password reset email.
 */
export async function sendAccountPasswordReset(email: string): Promise<void> {
  ensureFirebaseConfigured();
  try {
    await sendPasswordResetEmail(auth, email.trim());
  } catch (authError) {
    logFirebaseOperationError("Auth PasswordReset", authError);
    throw authError;
  }
}

/**
 * Signs out the currently authenticated user.
 */
export async function logoutUserAccount(): Promise<void> {
  if (!isFirebaseConfigured) return;
  try {
    await signOut(auth);
    console.log("[AquaPure Auth] Signed out successfully.");
  } catch (authError) {
    logFirebaseOperationError("Auth Logout", authError);
    throw authError;
  }
}

/**
 * Fetches the authenticated user's profile and role from Firestore `users/{uid}`.
 * If the user is a dealer, also checks `dealerApplications/{uid}` so admin approval
 * updates are reflected even if only dealerApplications or users was updated.
 */
async function readDocumentDataFast(
  collectionName: string,
  documentId: string
): Promise<Record<string, unknown> | null> {
  const sdkRead = withFirestoreTimeout(
    getDoc(doc(db, collectionName, documentId)).then((snap) =>
      snap.exists() ? (snap.data() as Record<string, unknown>) : null
    ),
    3500
  );

  if (Platform.OS !== "web") {
    return raceFirstSuccess([
      sdkRead,
      fetchFirestoreDocViaRest(collectionName, documentId),
    ]);
  }

  try {
    return await sdkRead;
  } catch (sdkError) {
    if (isPermissionDeniedError(sdkError)) {
      throw sdkError;
    }
    return fetchFirestoreDocViaRest(collectionName, documentId);
  }
}

export async function fetchUserProfileFromFirestore(
  uid: string
): Promise<UserProfile | null> {
  if (!isFirebaseConfigured) return null;

  let userData: Record<string, unknown> | null;
  try {
    userData = await readDocumentDataFast("users", uid);
  } catch (firestoreError) {
    logFirebaseOperationError(
      `Firestore Read users/${uid}`,
      firestoreError
    );
    throw firestoreError;
  }

  if (!userData) {
    console.warn(
      `[AquaPure Firestore] Document users/${uid} does not exist yet.`
    );

    // Fallback: if a dealer application exists without a users/{uid} doc, preserve dealer role.
    try {
      const appData = await readDocumentDataFast("dealerApplications", uid);
      if (appData) {
        const rawAppStatus = String(appData.status ?? "pending")
          .trim()
          .toLowerCase();
        const normalizedAppStatus: DealerApprovalStatus =
          rawAppStatus === "approved" || rawAppStatus === "rejected"
            ? rawAppStatus
            : "pending";

        return {
          uid,
          fullName: String(appData.dealerName ?? "AquaPure Dealer"),
          email: String(appData.email ?? ""),
          phone: String(appData.phone ?? ""),
          role: "dealer",
          dealerStatus: normalizedAppStatus,
          businessName: appData.businessName
            ? String(appData.businessName)
            : undefined,
          businessAddress: appData.businessAddress
            ? String(appData.businessAddress)
            : undefined,
        };
      }
    } catch {
      // Ignore fallback error and let AuthContext handle missing profile.
    }

    return null;
  }

  const rawRole = String(userData.role ?? "customer").trim().toLowerCase();
  const normalizedRole: UserRole =
    rawRole === "dealer" || rawRole === "admin" ? rawRole : "customer";

  let normalizedDealerStatus: DealerApprovalStatus = null;

  if (normalizedRole === "dealer") {
    const rawUserDealerStatus = String(userData.dealerStatus ?? "pending")
      .trim()
      .toLowerCase();
    normalizedDealerStatus =
      rawUserDealerStatus === "approved" || rawUserDealerStatus === "rejected"
        ? rawUserDealerStatus
        : "pending";

    // Cross-check the dealerApplications/{uid} document for the latest admin decision.
    try {
      const appData = await readDocumentDataFast("dealerApplications", uid);
      if (appData) {
        const appStatus = String(appData.status ?? "")
          .trim()
          .toLowerCase();
        if (
          appStatus === "pending" ||
          appStatus === "approved" ||
          appStatus === "rejected"
        ) {
          normalizedDealerStatus = appStatus;
        }
      }
    } catch {
      // Fall back to users/{uid}.dealerStatus if dealerApplications read is unavailable.
    }
  }

  const resolvedFullName = String(
    userData.fullName ??
      userData.fullname ??
      userData.name ??
      userData.displayName ??
      userData.dealerName ??
      ""
  ).trim();
  const resolvedPhone = String(
    userData.phone ?? userData.phoneNumber ?? userData.mobile ?? ""
  ).trim();
  const resolvedAddressLine = String(
    userData.addressLine ?? userData.address ?? userData.businessAddress ?? ""
  ).trim();

  return {
    uid,
    fullName: resolvedFullName || "AquaPure User",
    email: String(userData.email ?? ""),
    phone: resolvedPhone,
    role: normalizedRole,
    dealerStatus: normalizedDealerStatus,
    businessName: userData.businessName
      ? String(userData.businessName)
      : undefined,
    gstNumber: userData.gstNumber ? String(userData.gstNumber) : undefined,
    businessAddress: userData.businessAddress
      ? String(userData.businessAddress)
      : undefined,
    addressLine: resolvedAddressLine || undefined,
    city: userData.city ? String(userData.city) : undefined,
    state: userData.state ? String(userData.state) : undefined,
    pincode: userData.pincode ? String(userData.pincode) : undefined,
  };
}

/**
 * Updates only delivery contact/address fields on `users/{uid}` without
 * touching role, dealerStatus, or uid (enforced by Firestore security rules).
 */
export async function updateCustomerSavedAddress(
  uid: string,
  address: {
    phone: string;
    addressLine: string;
    city: string;
    state: string;
    pincode: string;
  }
): Promise<void> {
  ensureFirebaseConfigured();

  const userRef = doc(db, "users", uid);
  const existingSnap = await getDoc(userRef);
  const payload = {
    phone: address.phone.trim(),
    addressLine: address.addressLine.trim(),
    city: address.city.trim(),
    state: address.state.trim(),
    pincode: address.pincode.trim(),
    updatedAt: serverTimestamp(),
  };

  if (existingSnap.exists()) {
    await updateDoc(userRef, payload);
  } else {
    await setDoc(userRef, {
      uid,
      fullName: auth.currentUser?.displayName?.trim() || "AquaPure Customer",
      name: auth.currentUser?.displayName?.trim() || "AquaPure Customer",
      email: auth.currentUser?.email?.trim().toLowerCase() ?? "",
      role: "customer",
      dealerStatus: null,
      ...payload,
      createdAt: serverTimestamp(),
    });
  }
}

/**
 * Updates editable customer profile and delivery address fields in `users/{uid}`
 * while leaving role, dealerStatus, and uid untouched.
 */
export async function updateCustomerProfileDetails(
  uid: string,
  details: {
    fullName: string;
    phone: string;
    addressLine: string;
    city: string;
    state: string;
    pincode: string;
    businessName?: string;
    businessAddress?: string;
    gstNumber?: string;
  }
): Promise<void> {
  ensureFirebaseConfigured();

  const userRef = doc(db, "users", uid);
  const existingSnap = await getDoc(userRef);

  const editableFields: Record<string, unknown> = {
    name: details.fullName.trim(),
    fullName: details.fullName.trim(),
    phone: details.phone.trim(),
    addressLine: details.addressLine.trim(),
    city: details.city.trim(),
    state: details.state.trim(),
    pincode: details.pincode.trim(),
    updatedAt: serverTimestamp(),
  };

  if (details.businessName !== undefined) {
    editableFields.businessName = details.businessName.trim();
  }
  if (details.businessAddress !== undefined) {
    editableFields.businessAddress = details.businessAddress.trim();
  }
  if (details.gstNumber !== undefined) {
    editableFields.gstNumber = details.gstNumber.trim();
  }

  if (existingSnap.exists()) {
    await updateDoc(userRef, editableFields);
  } else {
    await setDoc(userRef, {
      uid,
      email: auth.currentUser?.email?.trim().toLowerCase() ?? "",
      role: "customer",
      dealerStatus: null,
      ...editableFields,
      createdAt: serverTimestamp(),
    });
  }
}
