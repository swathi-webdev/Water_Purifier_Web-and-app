/**
 * Firebase Error Message Helper
 *
 * Converts raw Firebase Auth and Firestore error codes into clear,
 * user-friendly messages suitable for mobile alerts and UI error banners.
 */

export type FirebaseErrorCategory = "config" | "permission" | "network" | "unknown";

export interface ClassifiedFirebaseError {
  category: FirebaseErrorCategory;
  title: string;
  message: string;
}

export function getFriendlyFirebaseErrorMessage(error: unknown): string {
  const errorCode =
    typeof error === "object" && error !== null && "code" in error
      ? String((error as { code?: unknown }).code ?? "")
      : "";

  const fallbackMessage =
    error instanceof Error ? error.message : "Something went wrong. Please try again.";

  switch (errorCode) {
    case "auth/invalid-email":
      return "Please enter a valid email address.";
    case "auth/user-disabled":
      return "This account has been disabled. Please contact support.";
    case "auth/user-not-found":
      return "No account was found with this email address.";
    case "auth/wrong-password":
    case "auth/invalid-credential":
      return "Incorrect email or password. Please check and try again.";
    case "auth/email-already-in-use":
      return "An account with this email already exists. Try signing in instead.";
    case "auth/weak-password":
      return "Password is too weak. Please use at least 6 characters.";
    case "auth/too-many-requests":
      return "Too many failed attempts. Please wait a moment and try again.";
    case "auth/network-request-failed":
      return "Network error. Please check your internet connection.";
    case "auth/operation-not-allowed":
      return "Email/Password sign-in is disabled in Firebase Console. Enable it under Authentication -> Sign-in method.";
    case "auth/configuration-not-found":
      return "Firebase Authentication is not configured for this project. Enable Authentication in Firebase Console.";
    case "auth/invalid-api-key":
      return "Invalid Firebase API key. Check your EXPO_PUBLIC_FIREBASE_* values in the root .env file and restart Expo with -c.";
    case "permission-denied":
      return "Permission denied by Firestore rules. Publish firestore.rules in Firebase Console -> Firestore Database -> Rules.";
    case "unavailable":
    case "deadline-exceeded":
      return "Cloud Firestore is temporarily unreachable. Check your phone's internet connection and try again.";
    default:
      return fallbackMessage;
  }
}

/**
 * Distinguishes between missing Firebase configuration, Firestore permission
 * errors, network failures, and unexpected runtime errors for clear UI states.
 */
export function classifyFirebaseError(error: unknown): ClassifiedFirebaseError {
  const errorCode =
    typeof error === "object" && error !== null && "code" in error
      ? String((error as { code?: unknown }).code ?? "")
      : "";
  const rawMessage = error instanceof Error ? error.message : String(error ?? "");
  const lowerMessage = rawMessage.toLowerCase();
  const friendlyMessage = getFriendlyFirebaseErrorMessage(error);

  if (
    errorCode === "auth/invalid-api-key" ||
    errorCode === "auth/configuration-not-found" ||
    lowerMessage.includes("missing or placeholder firebase") ||
    lowerMessage.includes("firebase is not configured") ||
    lowerMessage.includes("expo_public_firebase_")
  ) {
    return {
      category: "config",
      title: "Firebase Configuration Missing",
      message: friendlyMessage,
    };
  }

  if (
    errorCode === "permission-denied" ||
    lowerMessage.includes("missing or insufficient permissions") ||
    lowerMessage.includes("permission-denied")
  ) {
    return {
      category: "permission",
      title: "Firestore Permission Denied",
      message: friendlyMessage,
    };
  }

  if (
    errorCode === "unavailable" ||
    errorCode === "deadline-exceeded" ||
    errorCode === "auth/network-request-failed" ||
    lowerMessage.includes("network request failed") ||
    lowerMessage.includes("failed to fetch") ||
    lowerMessage.includes("timed out") ||
    lowerMessage.includes("offline")
  ) {
    return {
      category: "network",
      title: "Network / Firestore Unreachable",
      message: friendlyMessage,
    };
  }

  return {
    category: "unknown",
    title: "Could Not Load Products",
    message: friendlyMessage,
  };
}
