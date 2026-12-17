/**
 * Firestore Customer Notifications Service
 *
 * Manages customer notifications (`Order confirmation`, `Order updates`,
 * `Service updates`, and `Promotional notifications`) in the `notifications` collection.
 */

import {
  addDoc,
  collection,
  doc,
  getDocs,
  query,
  serverTimestamp,
  updateDoc,
  where,
} from "firebase/firestore";

import { ensureFirebaseConfigured, logFirebaseOperationError } from "./authService";
import { db } from "./firebaseConfig";

export type NotificationCategory =
  | "Order confirmation"
  | "Order updates"
  | "Service updates"
  | "Promotional notifications";

export interface AppNotification {
  id: string;
  userId: string;
  type: NotificationCategory;
  title: string;
  message: string;
  relatedId?: string;
  isRead: boolean;
  createdAtMs: number;
  createdAtLabel: string;
}

function formatNotificationTime(rawValue: unknown): { ms: number; label: string } {
  if (
    rawValue &&
    typeof rawValue === "object" &&
    "toDate" in rawValue &&
    typeof (rawValue as { toDate?: () => Date }).toDate === "function"
  ) {
    const date = (rawValue as { toDate: () => Date }).toDate();
    return {
      ms: date.getTime(),
      label: date.toLocaleString("en-IN", {
        day: "2-digit",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
      }),
    };
  }

  return {
    ms: Date.now(),
    label: "Just now",
  };
}

function normalizeNotificationCategory(rawType: unknown): NotificationCategory {
  const value = String(rawType ?? "Order updates");
  const validTypes: NotificationCategory[] = [
    "Order confirmation",
    "Order updates",
    "Service updates",
    "Promotional notifications",
  ];
  return validTypes.includes(value as NotificationCategory)
    ? (value as NotificationCategory)
    : "Order updates";
}

function mapFirestoreNotification(
  documentId: string,
  data: Record<string, unknown>
): AppNotification {
  const timeInfo = formatNotificationTime(data.createdAt);

  return {
    id: documentId,
    userId: String(data.userId ?? ""),
    type: normalizeNotificationCategory(data.type),
    title: String(data.title ?? "AquaPure Update"),
    message: String(data.message ?? ""),
    relatedId: data.relatedId ? String(data.relatedId) : undefined,
    isRead: Boolean(data.isRead),
    createdAtMs: timeInfo.ms,
    createdAtLabel: timeInfo.label,
  };
}

/**
 * Saves an automated confirmation notification for the customer in Firestore.
 */
export async function createUserNotificationInFirestore(input: {
  userId: string;
  type: "Order confirmation" | "Service updates";
  title: string;
  message: string;
  relatedId?: string;
}): Promise<void> {
  ensureFirebaseConfigured();

  try {
    await addDoc(collection(db, "notifications"), {
      userId: input.userId,
      type: input.type,
      title: input.title,
      message: input.message,
      relatedId: input.relatedId ?? "",
      isRead: false,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    logFirebaseOperationError("Create Notification", error);
  }
}

/**
 * Fetches personal notifications for the signed-in user plus broadcast promotions.
 * Sorts newest-first in JavaScript so no composite index is required.
 */
export async function fetchUserNotificationsFromFirestore(
  userId: string | null
): Promise<AppNotification[]> {
  ensureFirebaseConfigured();

  try {
    const queries = [
      getDocs(
        query(collection(db, "notifications"), where("userId", "==", "all"))
      ),
    ];

    if (userId) {
      queries.push(
        getDocs(
          query(collection(db, "notifications"), where("userId", "==", userId))
        )
      );
    }

    const snapshots = await Promise.all(queries);
    const mergedById = new Map<string, AppNotification>();

    for (const snap of snapshots) {
      for (const notifDoc of snap.docs) {
        mergedById.set(
          notifDoc.id,
          mapFirestoreNotification(
            notifDoc.id,
            notifDoc.data() as Record<string, unknown>
          )
        );
      }
    }

    return Array.from(mergedById.values()).sort(
      (a, b) => b.createdAtMs - a.createdAtMs
    );
  } catch (error) {
    logFirebaseOperationError("Fetch Notifications", error);
    throw error;
  }
}

/**
 * Marks a customer's personal notification as read.
 */
export async function markNotificationAsReadInFirestore(
  notificationId: string
): Promise<void> {
  ensureFirebaseConfigured();

  await updateDoc(doc(db, "notifications", notificationId), {
    isRead: true,
  });
}
