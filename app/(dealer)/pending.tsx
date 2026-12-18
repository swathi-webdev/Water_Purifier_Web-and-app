/**
 * Dealer Application Pending Screen
 *
 * Shown to dealers whose application status is still "pending".
 * Prevents pending dealers from accessing wholesale pricing or placing bulk orders.
 */

import { Ionicons } from "@expo/vector-icons";
import { useRootNavigationState, useRouter } from "expo-router";
import React, { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";

import {
  AnimatedButton,
  AnimatedFadeIn,
  useResponsiveLayout,
} from "../../components/aquapure/ResponsiveShell";
import {
  AQUAPURE_COLORS,
  AQUAPURE_RADIUS,
  AQUAPURE_SHADOW,
  AQUAPURE_SPACING,
} from "../../constants/aquapureTheme";
import {
  getDashboardRouteForProfile,
  useAuth,
} from "../../context/AuthContext";
import { getFriendlyFirebaseErrorMessage } from "../../services/firebaseErrorHelper";

export default function DealerPendingScreen() {
  const router = useRouter();
  const routerRef = useRef(router);
  routerRef.current = router;
  const rootNavigationState = useRootNavigationState();
  const { authContainerStyle } = useResponsiveLayout();
  const { userProfile, refreshUserProfile, logoutUser } = useAuth();
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  // Redirect non-dealers cleanly inside an effect once navigation is ready.
  useEffect(() => {
    if (!rootNavigationState?.key) return;
    if (userProfile && userProfile.role !== "dealer") {
      const route = getDashboardRouteForProfile(userProfile);
      routerRef.current.replace(route as never);
    }
  }, [rootNavigationState?.key, userProfile?.role, userProfile?.dealerStatus]);

  async function handleCheckApprovalStatus() {
    setIsRefreshing(true);
    try {
      const updatedProfile = await refreshUserProfile();
      if (updatedProfile?.role === "dealer") {
        if (updatedProfile.dealerStatus === "approved") {
          Alert.alert(
            "Approved!",
            "Your dealer account has been approved. Opening Dealer Dashboard."
          );
          router.replace("/(dealer)/(tabs)");
          return;
        }
        if (updatedProfile.dealerStatus === "rejected") {
          router.replace("/(dealer)/rejected");
          return;
        }
      }
      Alert.alert(
        "Still Pending",
        "Your application is still awaiting admin approval. Please check back later."
      );
    } catch (error) {
      Alert.alert("Status Check Failed", getFriendlyFirebaseErrorMessage(error));
    } finally {
      setIsRefreshing(false);
    }
  }

  async function handleLogout() {
    setIsLoggingOut(true);
    try {
      await logoutUser();
    } catch (error) {
      Alert.alert("Logout Failed", getFriendlyFirebaseErrorMessage(error));
    } finally {
      setIsLoggingOut(false);
    }
  }

  if (userProfile && userProfile.role !== "dealer") {
    return null;
  }

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <AnimatedFadeIn style={[styles.card, authContainerStyle]}>
        <View style={styles.iconCircle}>
          <Ionicons name="time-outline" size={40} color={AQUAPURE_COLORS.warning} />
        </View>

        <View style={styles.statusPill}>
          <Text style={styles.statusPillText}>PENDING ADMIN APPROVAL</Text>
        </View>

        <Text style={styles.title}>Application Under Review</Text>
        <Text style={styles.subtitle}>
          Your dealer application has been submitted. Please wait for admin approval before
          wholesale pricing and bulk ordering are unlocked.
        </Text>

        {userProfile ? (
          <View style={styles.detailsBox}>
            <Text style={styles.detailRow}>
              <Text style={styles.detailLabel}>Dealer: </Text>
              {userProfile.fullName}
            </Text>
            {userProfile.businessName ? (
              <Text style={styles.detailRow}>
                <Text style={styles.detailLabel}>Business: </Text>
                {userProfile.businessName}
              </Text>
            ) : null}
            <Text style={styles.detailRow}>
              <Text style={styles.detailLabel}>Email: </Text>
              {userProfile.email}
            </Text>
          </View>
        ) : null}

        <AnimatedButton
          title="Check Approval Status"
          variant="primary"
          loading={isRefreshing}
          onPress={handleCheckApprovalStatus}
          style={styles.primaryButton}
        />

        <Pressable
          disabled={isLoggingOut}
          onPress={handleLogout}
          style={styles.logoutButton}>
          {isLoggingOut ? (
            <ActivityIndicator color={AQUAPURE_COLORS.danger} />
          ) : (
            <Text style={styles.logoutText}>Logout</Text>
          )}
        </Pressable>
      </AnimatedFadeIn>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flexGrow: 1,
    justifyContent: "center",
    padding: AQUAPURE_SPACING.xl,
    backgroundColor: AQUAPURE_COLORS.background,
  },
  card: {
    backgroundColor: AQUAPURE_COLORS.secondary,
    borderRadius: AQUAPURE_RADIUS.lg,
    padding: AQUAPURE_SPACING.xl,
    alignItems: "center",
    borderWidth: 1,
    borderColor: AQUAPURE_COLORS.border,
    ...AQUAPURE_SHADOW,
  },
  iconCircle: {
    width: 76,
    height: 76,
    borderRadius: 38,
    backgroundColor: AQUAPURE_COLORS.warningBackground,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: AQUAPURE_SPACING.md,
  },
  statusPill: {
    backgroundColor: AQUAPURE_COLORS.warningBackground,
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: AQUAPURE_RADIUS.full,
    marginBottom: AQUAPURE_SPACING.md,
  },
  statusPillText: {
    fontSize: 11,
    fontWeight: "700",
    color: AQUAPURE_COLORS.warning,
  },
  title: {
    fontSize: 21,
    fontWeight: "700",
    color: AQUAPURE_COLORS.text,
    textAlign: "center",
  },
  subtitle: {
    fontSize: 13,
    color: AQUAPURE_COLORS.textMuted,
    textAlign: "center",
    marginTop: 8,
    lineHeight: 20,
  },
  detailsBox: {
    width: "100%",
    backgroundColor: AQUAPURE_COLORS.background,
    borderRadius: AQUAPURE_RADIUS.md,
    padding: AQUAPURE_SPACING.md,
    marginTop: AQUAPURE_SPACING.lg,
    borderWidth: 1,
    borderColor: AQUAPURE_COLORS.border,
    gap: 6,
  },
  detailRow: {
    fontSize: 13,
    color: AQUAPURE_COLORS.text,
  },
  detailLabel: {
    fontWeight: "700",
  },
  primaryButton: {
    width: "100%",
    height: 48,
    backgroundColor: AQUAPURE_COLORS.primary,
    borderRadius: AQUAPURE_RADIUS.md,
    alignItems: "center",
    justifyContent: "center",
    marginTop: AQUAPURE_SPACING.xl,
  },
  primaryButtonText: {
    color: AQUAPURE_COLORS.secondary,
    fontSize: 15,
    fontWeight: "700",
  },
  logoutButton: {
    width: "100%",
    height: 46,
    backgroundColor: AQUAPURE_COLORS.dangerBackground,
    borderRadius: AQUAPURE_RADIUS.md,
    alignItems: "center",
    justifyContent: "center",
    marginTop: AQUAPURE_SPACING.md,
  },
  logoutText: {
    color: AQUAPURE_COLORS.danger,
    fontSize: 14,
    fontWeight: "700",
  },
});
