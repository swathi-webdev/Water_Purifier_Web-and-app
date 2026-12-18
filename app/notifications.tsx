/**
 * Notifications Screen (Stage 4: Live Firestore Notifications)
 *
 * Loads customer notifications (`Order confirmation`, `Order updates`,
 * `Service updates`, and `Promotional notifications`) from Firestore,
 * supports pull-to-refresh, and marks personal items as read on tap.
 */

import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect, useRouter } from "expo-router";
import { collection, onSnapshot, query, where } from "firebase/firestore";
import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";

import {
  AnimatedFadeIn,
  AnimatedPressable,
  useResponsiveLayout,
} from "../components/aquapure/ResponsiveShell";
import { EmptyState } from "../components/aquapure/SectionAndEmpty";
import {
  AQUAPURE_COLORS,
  AQUAPURE_RADIUS,
  AQUAPURE_SHADOW,
  AQUAPURE_SPACING,
} from "../constants/aquapureTheme";
import { useAuth } from "../context/AuthContext";
import { db, isFirebaseConfigured } from "../services/firebaseConfig";
import { classifyFirebaseError } from "../services/firebaseErrorHelper";
import {
  fetchUserNotificationsFromFirestore,
  markNotificationAsReadInFirestore,
  type AppNotification,
  type NotificationCategory,
} from "../services/notificationService";

const NOTIFICATION_ICONS: Record<
  NotificationCategory,
  keyof typeof Ionicons.glyphMap
> = {
  "Order confirmation": "checkmark-circle-outline",
  "Order updates": "cube-outline",
  "Service updates": "build-outline",
  "Promotional notifications": "pricetag-outline",
};

export default function NotificationsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { isTablet, mobileHorizontalPadding, narrowContainerStyle } =
    useResponsiveLayout();
  const { currentUser, isAuthenticated } = useAuth();

  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [isLoadingNotifications, setIsLoadingNotifications] = useState(true);
  const [errorTitle, setErrorTitle] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const loadNotifications = useCallback(async () => {
    setIsLoadingNotifications(true);
    setErrorTitle(null);
    setErrorMessage(null);

    try {
      const uid = isAuthenticated && currentUser ? currentUser.uid : null;
      const items = await fetchUserNotificationsFromFirestore(uid);
      setNotifications(items);
    } catch (error) {
      const classified = classifyFirebaseError(error);
      setErrorTitle(classified.title);
      setErrorMessage(classified.message);
    } finally {
      setIsLoadingNotifications(false);
    }
  }, [currentUser, isAuthenticated]);

  useFocusEffect(
    useCallback(() => {
      loadNotifications();
    }, [loadNotifications])
  );

  useEffect(() => {
    if (!isFirebaseConfigured) return;
    const uid = isAuthenticated && currentUser ? currentUser.uid : null;
    const unsubs = [
      onSnapshot(
        query(collection(db, "notifications"), where("userId", "==", "all")),
        () => loadNotifications(),
        () => undefined
      ),
    ];
    if (uid) {
      unsubs.push(
        onSnapshot(
          query(collection(db, "notifications"), where("userId", "==", uid)),
          () => loadNotifications(),
          () => undefined
        )
      );
    }
    return () => unsubs.forEach((u) => u());
  }, [currentUser, isAuthenticated, loadNotifications]);

  async function handleNotificationPress(item: AppNotification) {
    if (!item.isRead && currentUser && item.userId === currentUser.uid) {
      setNotifications((prev) =>
        prev.map((entry) =>
          entry.id === item.id ? { ...entry, isRead: true } : entry
        )
      );
      try {
        await markNotificationAsReadInFirestore(item.id);
      } catch {
        // Non-blocking UI mark-read fallback.
      }
    }

    if (
      item.relatedId &&
      (item.type === "Order confirmation" || item.type === "Order updates")
    ) {
      router.push({
        pathname: "/order/[id]",
        params: { id: item.relatedId },
      });
    } else if (item.type === "Service updates") {
      router.push("/service-booking");
    }
  }

  return (
    <SafeAreaView style={styles.screen} edges={["bottom"]}>
      {isLoadingNotifications && notifications.length === 0 ? (
        <View style={styles.centerState}>
          <ActivityIndicator size="large" color={AQUAPURE_COLORS.primary} />
          <Text style={styles.loadingText}>Loading notifications...</Text>
        </View>
      ) : errorMessage ? (
        <View style={styles.centerState}>
          <EmptyState
            iconName="cloud-offline-outline"
            title={errorTitle ?? "Unable to Load Notifications"}
            message={errorMessage}
            buttonLabel="Retry"
            onPressButton={loadNotifications}
          />
        </View>
      ) : (
        <FlatList
          data={notifications}
          keyExtractor={(item) => item.id}
          refreshing={isLoadingNotifications}
          onRefresh={loadNotifications}
          contentContainerStyle={[
            styles.listContent,
            narrowContainerStyle,
            !isTablet && {
              paddingHorizontal: mobileHorizontalPadding,
              paddingBottom: AQUAPURE_SPACING.xl + insets.bottom,
            },
          ]}
          renderItem={({ item, index }) => (
            <AnimatedFadeIn delay={Math.min(index, 8) * 35}>
            <AnimatedPressable
              onPress={() => handleNotificationPress(item)}
              style={[styles.card, !item.isRead && styles.unreadCard]}>
              <View style={styles.iconCircle}>
                <Ionicons
                  name={NOTIFICATION_ICONS[item.type]}
                  size={20}
                  color={AQUAPURE_COLORS.primary}
                />
              </View>
              <View style={styles.textCol}>
                <View style={styles.topRow}>
                  <Text style={styles.typeLabel}>{item.type}</Text>
                  <Text style={styles.timeText}>{item.createdAtLabel}</Text>
                </View>
                <Text style={styles.title}>{item.title}</Text>
                <Text style={styles.message}>{item.message}</Text>
              </View>
            </AnimatedPressable>
            </AnimatedFadeIn>
          )}
          ListEmptyComponent={
            <EmptyState
              iconName="notifications-off-outline"
              title="No Notifications Yet"
              message={
                isAuthenticated
                  ? "Order confirmations, delivery tracking updates, service updates, and offers will appear here."
                  : "Sign in to receive your personalized order confirmations and service booking updates."
              }
              buttonLabel={isAuthenticated ? "Refresh" : "Sign In"}
              onPressButton={
                isAuthenticated
                  ? loadNotifications
                  : () => router.push("/(auth)/login")
              }
            />
          }
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: AQUAPURE_COLORS.background,
  },
  centerState: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: AQUAPURE_SPACING.xl,
    gap: AQUAPURE_SPACING.md,
  },
  loadingText: {
    fontSize: 13,
    color: AQUAPURE_COLORS.textMuted,
  },
  listContent: {
    padding: AQUAPURE_SPACING.lg,
    flexGrow: 1,
  },
  card: {
    flexDirection: "row",
    backgroundColor: AQUAPURE_COLORS.secondary,
    borderRadius: AQUAPURE_RADIUS.lg,
    padding: AQUAPURE_SPACING.md,
    marginBottom: AQUAPURE_SPACING.md,
    borderWidth: 1,
    borderColor: AQUAPURE_COLORS.border,
    ...AQUAPURE_SHADOW,
  },
  unreadCard: {
    borderColor: AQUAPURE_COLORS.accent,
    backgroundColor: "#F7FCFC",
  },
  iconCircle: {
    flexShrink: 0,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: AQUAPURE_COLORS.primaryLight,
    alignItems: "center",
    justifyContent: "center",
    marginRight: AQUAPURE_SPACING.md,
  },
  textCol: {
    flex: 1,
    minWidth: 0,
  },
  topRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 4,
    gap: 4,
  },
  typeLabel: {
    flexShrink: 1,
    fontSize: 11,
    fontWeight: "700",
    color: AQUAPURE_COLORS.accent,
  },
  timeText: {
    flexShrink: 0,
    fontSize: 11,
    color: AQUAPURE_COLORS.textLight,
  },
  title: {
    fontSize: 14,
    fontWeight: "700",
    color: AQUAPURE_COLORS.text,
  },
  message: {
    fontSize: 12,
    color: AQUAPURE_COLORS.textMuted,
    marginTop: 4,
    lineHeight: 17,
  },
});
