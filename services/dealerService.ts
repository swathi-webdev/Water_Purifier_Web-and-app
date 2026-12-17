/**
 * Dealer Application & Approval Service
 *
 * Manages dealer registration (`users` + `dealerApplications` collections),
 * reading application status, and admin approval/rejection operations prepared
 * for the Stage 6 Admin Web Dashboard.
 */

import { createUserWithEmailAndPassword, type User } from "firebase/auth";
import {
  collection,
  doc,
  getDoc,
  getDocs,
  serverTimestamp,
  setDoc,
  updateDoc,
} from "firebase/firestore";

import {
  createTypedServiceError,
  ensureFirebaseConfigured,
  logFirebaseOperationError,
  rollbackPartialRegistration,
  type UserProfile,
} from "./authService";
import { auth, db, isFirebaseConfigured } from "./firebaseConfig";

export interface SubmitDealerApplicationInput {
  dealerName: string;
  email: string;
  phone: string;
  businessName: string;
  businessAddress: string;
  password: string;
}

export interface DealerApplicationRecord {
  id: string;
  uid: string;
  dealerName: string;
  email: string;
  phone: string;
  businessName: string;
  businessAddress: string;
  status: "pending" | "approved" | "rejected";
  rejectionReason?: string;
}

/**
 * Creates a Firebase Auth account for a new dealer, writes their `users/{uid}`
 * profile with dealerStatus = "pending", and stores their application inside
 * `dealerApplications/{uid}`. Dealers cannot auto-approve themselves.
 */
export async function submitDealerApplication(
  input: SubmitDealerApplicationInput
): Promise<{ profile: UserProfile; application: DealerApplicationRecord }> {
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
      `[AquaPure Auth] Dealer Auth account created uid=${firebaseUser.uid}`
    );
  } catch (authError) {
    logFirebaseOperationError("Auth Dealer Register", authError);
    throw authError;
  }

  const normalizedEmail = input.email.trim().toLowerCase();

  const userProfileDocument = {
    uid: firebaseUser.uid,
    fullName: input.dealerName.trim(),
    email: normalizedEmail,
    phone: input.phone.trim(),
    businessName: input.businessName.trim(),
    businessAddress: input.businessAddress.trim(),
    role: "dealer" as const,
    dealerStatus: "pending" as const,
    createdAt: serverTimestamp(),
  };

  const applicationDocument = {
    uid: firebaseUser.uid,
    dealerName: input.dealerName.trim(),
    email: normalizedEmail,
    phone: input.phone.trim(),
    businessName: input.businessName.trim(),
    businessAddress: input.businessAddress.trim(),
    status: "pending" as const,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  // Write both documents linked by the Firebase Auth UID (never store plain-text password).
  try {
    await setDoc(doc(db, "users", firebaseUser.uid), userProfileDocument);
    await setDoc(
      doc(db, "dealerApplications", firebaseUser.uid),
      applicationDocument
    );
    console.log(
      `[AquaPure Firestore] Pending dealer application saved for uid=${firebaseUser.uid}`
    );
  } catch (firestoreError) {
    logFirebaseOperationError(
      `Firestore Dealer Write uid=${firebaseUser.uid}`,
      firestoreError
    );
    await rollbackPartialRegistration(firebaseUser);
    throw createTypedServiceError(
      "Cloud Firestore",
      "Auth succeeded, but saving dealer application to Firestore failed.",
      firestoreError
    );
  }

  return {
    profile: {
      uid: firebaseUser.uid,
      fullName: userProfileDocument.fullName,
      email: userProfileDocument.email,
      phone: userProfileDocument.phone,
      role: "dealer",
      dealerStatus: "pending",
      businessName: userProfileDocument.businessName,
      businessAddress: userProfileDocument.businessAddress,
    },
    application: {
      id: firebaseUser.uid,
      uid: firebaseUser.uid,
      dealerName: applicationDocument.dealerName,
      email: applicationDocument.email,
      phone: applicationDocument.phone,
      businessName: applicationDocument.businessName,
      businessAddress: applicationDocument.businessAddress,
      status: "pending",
    },
  };
}

/**
 * Fetches a single dealer application by Firebase UID.
 */
export async function fetchDealerApplicationByUid(
  uid: string
): Promise<DealerApplicationRecord | null> {
  if (!isFirebaseConfigured) return null;

  const snapshot = await getDoc(doc(db, "dealerApplications", uid));
  if (!snapshot.exists()) return null;

  const data = snapshot.data();
  const rawStatus = String(data.status ?? "pending");
  const normalizedStatus: DealerApplicationRecord["status"] =
    rawStatus === "approved" || rawStatus === "rejected" ? rawStatus : "pending";

  return {
    id: snapshot.id,
    uid: String(data.uid ?? snapshot.id),
    dealerName: String(data.dealerName ?? ""),
    email: String(data.email ?? ""),
    phone: String(data.phone ?? ""),
    businessName: String(data.businessName ?? ""),
    businessAddress: String(data.businessAddress ?? ""),
    status: normalizedStatus,
    rejectionReason: data.rejectionReason ? String(data.rejectionReason) : undefined,
  };
}

/**
 * Lists all dealer applications (for Admin Web Dashboard in Stage 6;
 * protected by Firestore security rules so only admins can read all applications).
 */
export async function fetchAllDealerApplications(): Promise<
  DealerApplicationRecord[]
> {
  ensureFirebaseConfigured();

  const snapshot = await getDocs(collection(db, "dealerApplications"));
  return snapshot.docs.map((applicationDoc) => {
    const data = applicationDoc.data();
    const rawStatus = String(data.status ?? "pending");
    const status: DealerApplicationRecord["status"] =
      rawStatus === "approved" || rawStatus === "rejected" ? rawStatus : "pending";

    return {
      id: applicationDoc.id,
      uid: String(data.uid ?? applicationDoc.id),
      dealerName: String(data.dealerName ?? ""),
      email: String(data.email ?? ""),
      phone: String(data.phone ?? ""),
      businessName: String(data.businessName ?? ""),
      businessAddress: String(data.businessAddress ?? ""),
      status,
      rejectionReason: data.rejectionReason
        ? String(data.rejectionReason)
        : undefined,
    };
  });
}

/**
 * Approves a pending dealer application (Admin-only via Firestore security rules).
 */
export async function approveDealerApplication(dealerUid: string): Promise<void> {
  ensureFirebaseConfigured();

  await updateDoc(doc(db, "dealerApplications", dealerUid), {
    status: "approved",
    updatedAt: serverTimestamp(),
  });

  await updateDoc(doc(db, "users", dealerUid), {
    role: "dealer",
    dealerStatus: "approved",
  });
}

/**
 * Rejects a dealer application (Admin-only via Firestore security rules).
 */
export async function rejectDealerApplication(
  dealerUid: string,
  rejectionReason = "Application did not meet dealership criteria."
): Promise<void> {
  ensureFirebaseConfigured();

  await updateDoc(doc(db, "dealerApplications", dealerUid), {
    status: "rejected",
    rejectionReason,
    updatedAt: serverTimestamp(),
  });

  await updateDoc(doc(db, "users", dealerUid), {
    role: "dealer",
    dealerStatus: "rejected",
  });
}
