/**
 * Dealer Notifications Screen (Stage 5: Connected to Firestore Notifications)
 *
 * Loads dealer-specific notifications (bulk order confirmations, approval
 * updates, and announcements) from Firestore `notifications`.
 */

import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect } from "expo-router";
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
} from "../../components/aquapure/ResponsiveShell";
import { EmptyState } from "../../components/aquapure/SectionAndEmpty";
import {
  AQUAPURE_COLORS,
  AQUAPURE_RADIUS,
  AQUAPURE_SHADOW,
  AQUAPURE_SPACING,
} from "../../constants/aquapureTheme";
import { useAuth } from "../../context/AuthContext";
import { db, isFirebaseConfigured } from "../../services/firebaseConfig";
import { classifyFirebaseError } from "../../services/firebaseErrorHelper";
import {
  fetchUserNotificationsFromFirestore,
  markNotificationAsReadInFirestore,
  type AppNotification,
} from "../../services/notificationService";

export default function DealerNotificationsScreen() {
  const insets = useSafeAreaInsets();
  const { currentUser } = useAuth();
  const { isTablet, mobileHorizontalPadding, narrowContainerStyle } =
    useResponsiveLayout();

  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const loadDealerNotifications = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const items = await fetchUserNotificationsFromFirestore(
        currentUser?.uid ?? null
      );
      setNotifications(items);
    } catch (error) {
      setErrorMessage(classifyFirebaseError(error).message);
    } finally {
      setIsLoading(false);
    }
  }, [currentUser?.uid]);

  useFocusEffect(
    useCallback(() => {
      loadDealerNotifications();
    }, [loadDealerNotifications])
  );

  useEffect(() => {
    if (!isFirebaseConfigured) return;
    const unsubs = [
      onSnapshot(
        query(collection(db, "notifications"), where("userId", "==", "all")),
        () => loadDealerNotifications(),
        () => undefined
      ),
    ];
    if (currentUser?.uid) {
      unsubs.push(
        onSnapshot(
          query(
            collection(db, "notifications"),
            where("userId", "==", currentUser.uid)
          ),
          () => loadDealerNotifications(),
          () => undefined
        )
      );
    }
    return () => unsubs.forEach((u) => u());
  }, [currentUser?.uid, loadDealerNotifications]);

  async function handleTapNotification(item: AppNotification) {
    if (!item.isRead && currentUser && item.userId === currentUser.uid) {
      setNotifications((prev) =>
        prev.map((entry) =>
          entry.id === item.id ? { ...entry, isRead: true } : entry
        )
      );
      try {
        await markNotificationAsReadInFirestore(item.id);
      } catch {
        // Ignore non-blocking mark-read errors.
      }
    }
  }

  return (
    <SafeAreaView style={styles.screen} edges={["bottom"]}>
      {isLoading && notifications.length === 0 ? (
        <View style={styles.centerBox}>
          <ActivityIndicator size="large" color={AQUAPURE_COLORS.primaryDark} />
          <Text style={styles.loadingText}>Loading dealer notifications...</Text>
        </View>
      ) : errorMessage ? (
        <View style={styles.centerBox}>
          <EmptyState
            iconName="cloud-offline-outline"
            title="Unable to Load Notifications"
            message={errorMessage}
            buttonLabel="Retry"
            onPressButton={loadDealerNotifications}
          />
        </View>
      ) : (
        <FlatList
          contentContainerStyle={[
            styles.content,
            narrowContainerStyle,
            !isTablet && {
              paddingHorizontal: mobileHorizontalPadding,
              paddingBottom: AQUAPURE_SPACING.xl + insets.bottom,
            },
          ]}
          data={notifications}
          keyExtractor={(item) => item.id}
          refreshing={isLoading}
          onRefresh={loadDealerNotifications}
          renderItem={({ item, index }) => (
            <AnimatedFadeIn delay={Math.min(index, 8) * 35}>
            <AnimatedPressable
              onPress={() => handleTapNotification(item)}
              style={[styles.card, !item.isRead && styles.unreadCard]}>
              <View style={styles.iconCircle}>
                <Ionicons
                  name="notifications-outline"
                  size={20}
                  color={AQUAPURE_COLORS.primaryDark}
                />
              </View>
              <View style={styles.textCol}>
                <View style={styles.topRow}>
                  <Text style={styles.title}>{item.title}</Text>
                  <Text style={styles.time}>{item.createdAtLabel}</Text>
                </View>
                <Text style={styles.message}>{item.message}</Text>
              </View>
            </AnimatedPressable>
            </AnimatedFadeIn>
          )}
          ListEmptyComponent={
            <EmptyState
              iconName="notifications-off-outline"
              title="No Dealer Alerts Yet"
              message="Wholesale bulk order confirmations and dispatch updates will appear here."
              buttonLabel="Refresh"
              onPressButton={loadDealerNotifications}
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
  centerBox: {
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
  content: {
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
    borderColor: AQUAPURE_COLORS.primaryDark,
    backgroundColor: "#F5FAFB",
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
    gap: 4,
  },
  title: {
    flexShrink: 1,
    fontSize: 14,
    fontWeight: "700",
    color: AQUAPURE_COLORS.text,
  },
  time: {
    flexShrink: 0,
    fontSize: 11,
    color: AQUAPURE_COLORS.textLight,
  },
  message: {
    fontSize: 12,
    color: AQUAPURE_COLORS.textMuted,
    marginTop: 4,
    lineHeight: 17,
  },
});
