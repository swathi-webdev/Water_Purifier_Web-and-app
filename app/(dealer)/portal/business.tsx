/**
 * Dealer Business Profile Screen
 *
 * Displays dealer business information, approval badge, quick shortcuts to
 * dealer-specific offers and notifications, and Firebase Logout.
 */

import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React, { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";

import {
  AnimatedFadeIn,
  useResponsiveLayout,
} from "../../../components/aquapure/ResponsiveShell";
import {
  AQUAPURE_COLORS,
  AQUAPURE_RADIUS,
  AQUAPURE_SHADOW,
  AQUAPURE_SPACING,
} from "../../../constants/aquapureTheme";
import { useAuth } from "../../../context/AuthContext";
import { getFriendlyFirebaseErrorMessage } from "../../../services/firebaseErrorHelper";

export default function DealerBusinessProfileScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { userProfile, logoutUser } = useAuth();
  const { isTablet, mobileHorizontalPadding, narrowContainerStyle } =
    useResponsiveLayout();
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  async function performDealerLogout() {
    setIsLoggingOut(true);
    try {
      await logoutUser();
    } catch (error) {
      Alert.alert("Logout Failed", getFriendlyFirebaseErrorMessage(error));
    } finally {
      setIsLoggingOut(false);
    }
  }

  function handleDealerLogout() {
    if (Platform.OS === "web") {
      if (window.confirm("Sign out of your AquaPure Dealer account?")) {
        performDealerLogout();
      }
      return;
    }

    Alert.alert("Logout", "Sign out of your AquaPure Dealer account?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Logout",
        style: "destructive",
        onPress: performDealerLogout,
      },
    ]);
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={["top"]}>
      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          narrowContainerStyle,
          !isTablet && {
            paddingHorizontal: mobileHorizontalPadding,
            paddingBottom: AQUAPURE_SPACING.xxl + insets.bottom,
          },
        ]}>
        <AnimatedFadeIn>
        <Text style={styles.screenTitle}>Business Profile</Text>

        <View style={styles.profileCard}>
          <View style={styles.avatarCircle}>
            <Ionicons name="business" size={30} color={AQUAPURE_COLORS.secondary} />
          </View>
          <View style={styles.infoCol}>
            <Text style={styles.businessName}>
              {userProfile?.businessName ?? "AquaPure Dealership"}
            </Text>
            <Text style={styles.dealerName}>{userProfile?.fullName}</Text>
            <Text style={styles.metaText}>{userProfile?.email}</Text>
            {userProfile?.phone ? (
              <Text style={styles.metaText}>{userProfile.phone}</Text>
            ) : null}
            {userProfile?.businessAddress ? (
              <Text style={styles.metaText}>{userProfile.businessAddress}</Text>
            ) : null}
            <View style={styles.approvedBadge}>
              <Text style={styles.approvedBadgeText}>Approved Dealer</Text>
            </View>
          </View>
        </View>

        <View style={styles.menuCard}>
          <Pressable
            onPress={() => router.push("/edit-profile")}
            style={[styles.menuRow, styles.menuBorder]}>
            <Ionicons
              name="create-outline"
              size={20}
              color={AQUAPURE_COLORS.primary}
            />
            <Text style={styles.menuTitle}>Edit Business Profile</Text>
            <Ionicons
              name="chevron-forward"
              size={18}
              color={AQUAPURE_COLORS.textLight}
            />
          </Pressable>

          <Pressable
            onPress={() => router.push("/(dealer)/offers")}
            style={[styles.menuRow, styles.menuBorder]}>
            <Ionicons
              name="pricetag-outline"
              size={20}
              color={AQUAPURE_COLORS.primaryDark}
            />
            <Text style={styles.menuTitle}>Dealer-Specific Offers</Text>
            <Ionicons
              name="chevron-forward"
              size={18}
              color={AQUAPURE_COLORS.textLight}
            />
          </Pressable>

          <Pressable
            onPress={() => router.push("/(dealer)/notifications")}
            style={styles.menuRow}>
            <Ionicons
              name="notifications-outline"
              size={20}
              color={AQUAPURE_COLORS.primaryDark}
            />
            <Text style={styles.menuTitle}>Dealer Notifications</Text>
            <Ionicons
              name="chevron-forward"
              size={18}
              color={AQUAPURE_COLORS.textLight}
            />
          </Pressable>
        </View>

        <Pressable
          disabled={isLoggingOut}
          onPress={handleDealerLogout}
          style={styles.logoutButton}>
          {isLoggingOut ? (
            <ActivityIndicator color={AQUAPURE_COLORS.danger} />
          ) : (
            <>
              <Ionicons name="log-out-outline" size={20} color={AQUAPURE_COLORS.danger} />
              <Text style={styles.logoutText}>Logout</Text>
            </>
          )}
        </Pressable>
        </AnimatedFadeIn>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: AQUAPURE_COLORS.background,
  },
  scrollContent: {
    padding: AQUAPURE_SPACING.lg,
  },
  screenTitle: {
    fontSize: 22,
    fontWeight: "700",
    color: AQUAPURE_COLORS.text,
    marginBottom: AQUAPURE_SPACING.md,
  },
  profileCard: {
    flexDirection: "row",
    backgroundColor: AQUAPURE_COLORS.secondary,
    borderRadius: AQUAPURE_RADIUS.lg,
    padding: AQUAPURE_SPACING.lg,
    borderWidth: 1,
    borderColor: AQUAPURE_COLORS.border,
    marginBottom: AQUAPURE_SPACING.lg,
    ...AQUAPURE_SHADOW,
  },
  avatarCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: AQUAPURE_COLORS.primaryDark,
    alignItems: "center",
    justifyContent: "center",
    marginRight: AQUAPURE_SPACING.md,
  },
  infoCol: {
    flex: 1,
    minWidth: 0,
  },
  businessName: {
    fontSize: 16,
    fontWeight: "700",
    color: AQUAPURE_COLORS.text,
  },
  dealerName: {
    fontSize: 13,
    fontWeight: "600",
    color: AQUAPURE_COLORS.primaryDark,
    marginTop: 2,
  },
  metaText: {
    fontSize: 12,
    color: AQUAPURE_COLORS.textMuted,
    marginTop: 3,
  },
  approvedBadge: {
    alignSelf: "flex-start",
    backgroundColor: AQUAPURE_COLORS.successBackground,
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: AQUAPURE_RADIUS.full,
    marginTop: 8,
  },
  approvedBadgeText: {
    fontSize: 11,
    fontWeight: "700",
    color: AQUAPURE_COLORS.success,
  },
  menuCard: {
    backgroundColor: AQUAPURE_COLORS.secondary,
    borderRadius: AQUAPURE_RADIUS.lg,
    borderWidth: 1,
    borderColor: AQUAPURE_COLORS.border,
    overflow: "hidden",
    ...AQUAPURE_SHADOW,
  },
  menuRow: {
    flexDirection: "row",
    alignItems: "center",
    padding: AQUAPURE_SPACING.lg,
    gap: AQUAPURE_SPACING.md,
  },
  menuBorder: {
    borderBottomWidth: 1,
    borderBottomColor: AQUAPURE_COLORS.border,
  },
  menuTitle: {
    flex: 1,
    fontSize: 14,
    fontWeight: "700",
    color: AQUAPURE_COLORS.text,
  },
  logoutButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: AQUAPURE_COLORS.dangerBackground,
    borderRadius: AQUAPURE_RADIUS.md,
    paddingVertical: 14,
    marginTop: AQUAPURE_SPACING.xl,
  },
  logoutText: {
    fontSize: 15,
    fontWeight: "700",
    color: AQUAPURE_COLORS.danger,
  },
});
