/**
 * Outside-of-App System Notifications Service (Mobile & Web)
 *
 * Listens to live Firestore `notifications` documents for the active user
 * (plus broadcast `"all"` notifications) and triggers OS-level system
 * notifications via `expo-notifications` on Android/iOS and the Web
 * Notifications API in browsers.
 */

import * as Notifications from "expo-notifications";
import { collection, onSnapshot, query, where } from "firebase/firestore";
import { useEffect, useRef } from "react";
import { Platform } from "react-native";

import { useAuth } from "../context/AuthContext";
import { db, isFirebaseConfigured } from "./firebaseConfig";

let isNotificationHandlerConfigured = false;

export function configureSystemNotifications(): void {
  if (isNotificationHandlerConfigured || Platform.OS === "web") {
    return;
  }
  isNotificationHandlerConfigured = true;

  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: true,
    }),
  });

  if (Platform.OS === "android") {
    Notifications.setNotificationChannelAsync("aquapure-updates", {
      name: "AquaPure Updates",
      importance: Notifications.AndroidImportance.HIGH,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: "#087E8B",
    }).catch(() => undefined);
  }
}

export async function requestSystemNotificationPermission(): Promise<boolean> {
  try {
    if (Platform.OS === "web") {
      if (typeof window === "undefined" || !("Notification" in window)) {
        return false;
      }
      if (window.Notification.permission === "granted") {
        return true;
      }
      if (window.Notification.permission === "denied") {
        return false;
      }
      const result = await window.Notification.requestPermission();
      return result === "granted";
    }

    configureSystemNotifications();
    const current = await Notifications.getPermissionsAsync();
    if (current.status === "granted") {
      return true;
    }
    const requested = await Notifications.requestPermissionsAsync();
    return requested.status === "granted";
  } catch {
    return false;
  }
}

export async function showOutsideAppNotification(input: {
  title: string;
  body: string;
  data?: Record<string, unknown>;
}): Promise<void> {
  try {
    if (Platform.OS === "web") {
      if (
        typeof window !== "undefined" &&
        "Notification" in window &&
        window.Notification.permission === "granted"
      ) {
        new window.Notification(input.title, {
          body: input.body,
        });
      }
      return;
    }

    configureSystemNotifications();
    const current = await Notifications.getPermissionsAsync();
    if (current.status !== "granted") {
      return;
    }

    await Notifications.scheduleNotificationAsync({
      content: {
        title: input.title,
        body: input.body,
        sound: true,
        data: input.data ?? {},
      },
      trigger: null,
    });
  } catch {
    // Non-blocking: ignore OS notification delivery errors.
  }
}

/**
 * Invisible bridge mounted in RootLayout that listens for newly added
 * Firestore notifications and displays them outside the app.
 */
export function SystemNotificationBridge() {
  const { currentUser, isAuthenticated } = useAuth();
  const seenIdsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    configureSystemNotifications();
    requestSystemNotificationPermission();
  }, [isAuthenticated]);

  useEffect(() => {
    if (!isFirebaseConfigured) return;

    const uid = isAuthenticated && currentUser ? currentUser.uid : null;
    seenIdsRef.current = new Set();

    const subscribeToQuery = (q: ReturnType<typeof query>) => {
      let isInitialBatch = true;
      return onSnapshot(
        q,
        (snapshot) => {
          if (isInitialBatch) {
            snapshot.docs.forEach((d) => seenIdsRef.current.add(d.id));
            isInitialBatch = false;
            return;
          }

          snapshot.docChanges().forEach((change) => {
            if (change.type !== "added") return;
            const docId = change.doc.id;
            if (seenIdsRef.current.has(docId)) return;
            seenIdsRef.current.add(docId);

            const data = change.doc.data() as Record<string, unknown>;
            if (Boolean(data.isRead)) return;

            showOutsideAppNotification({
              title: String(data.title ?? "AquaPure Update"),
              body: String(data.message ?? "You have a new AquaPure notification."),
              data: {
                notificationId: docId,
                relatedId: String(data.relatedId ?? ""),
                type: String(data.type ?? ""),
              },
            });
          });
        },
        () => {
          // Ignore snapshot permission errors when signing out / switching users.
        }
      );
    };

    const unsubscribers = [
      subscribeToQuery(
        query(collection(db, "notifications"), where("userId", "==", "all"))
      ),
    ];

    if (uid) {
      unsubscribers.push(
        subscribeToQuery(
          query(collection(db, "notifications"), where("userId", "==", uid))
        )
      );
    }

    return () => {
      unsubscribers.forEach((unsub) => unsub());
    };
  }, [currentUser, isAuthenticated]);

  return null;
}
