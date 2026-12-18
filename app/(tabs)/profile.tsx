/**
 * Profile Screen (Connected to Firebase Authentication & Firestore Role)
 *
 * Shows the authenticated user's name, email, role badge (Customer / Dealer / Admin),
 * dealer approval status, service shortcuts, and working Firebase logout.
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
import { useAuth } from "../../context/AuthContext";
import { getFriendlyFirebaseErrorMessage } from "../../services/firebaseErrorHelper";

export default function ProfileScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { userProfile, isAuthenticated, isAuthLoading, logoutUser } = useAuth();
  const { isTablet, isCompactMobile, mobileHorizontalPadding, narrowContainerStyle } =
    useResponsiveLayout();
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  async function performLogout() {
    setIsLoggingOut(true);
    try {
      await logoutUser();
      router.replace("/(auth)/login");
    } catch (error) {
      Alert.alert("Logout Failed", getFriendlyFirebaseErrorMessage(error));
    } finally {
      setIsLoggingOut(false);
    }
  }

  function handleLogout() {
    if (Platform.OS === "web") {
      if (window.confirm("Are you sure you want to sign out of AquaPure?")) {
        performLogout();
      }
      return;
    }

    Alert.alert("Logout", "Are you sure you want to sign out of AquaPure?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Logout",
        style: "destructive",
        onPress: performLogout,
      },
    ]);
  }

  function getRoleBadgeLabel(): string {
    if (!userProfile) return "Guest";
    if (userProfile.role === "dealer") {
      const statusLabel = userProfile.dealerStatus ?? "pending";
      return `Dealer (${statusLabel})`;
    }
    if (userProfile.role === "admin") return "Admin";
    return "Customer";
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
        <Text style={styles.screenTitle}>My Profile</Text>

        <View style={[styles.profileCard, isCompactMobile && styles.profileCardCompact]}>
          <View style={styles.avatarCircle}>
            <Ionicons name="person" size={32} color={AQUAPURE_COLORS.secondary} />
          </View>

          {isAuthLoading ? (
            <View style={styles.profileInfo}>
              <ActivityIndicator color={AQUAPURE_COLORS.primary} />
            </View>
          ) : isAuthenticated && userProfile ? (
            <View style={styles.profileInfo}>
              <Text style={styles.customerName}>{userProfile.fullName}</Text>
              <Text style={styles.customerEmail}>{userProfile.email}</Text>
              {userProfile.phone ? (
                <Text style={styles.customerPhone}>{userProfile.phone}</Text>
              ) : null}
              <View style={styles.roleBadge}>
                <Text style={styles.roleBadgeText}>{getRoleBadgeLabel()}</Text>
              </View>
            </View>
          ) : (
            <>
              <View style={styles.profileInfo}>
                <Text style={styles.customerName}>Guest Customer</Text>
                <Text style={styles.customerEmail}>
                  Sign in to sync your profile & orders
                </Text>
              </View>
              <AnimatedButton
                title="Sign In"
                variant="primary"
                onPress={() => router.push("/(auth)/login")}
                style={styles.authButton}
              />
            </>
          )}
        </View>

        <View style={styles.menuCard}>
          {isAuthenticated ? (
            <ProfileMenuItem
              iconName="create-outline"
              title="Edit Profile"
              subtitle="Update your name and mobile number"
              onPress={() => router.push("/edit-profile")}
            />
          ) : null}
          <ProfileMenuItem
            iconName="construct-outline"
            title="Book Water Purifier Service"
            subtitle="Installation, repair, filter replacement"
            onPress={() => router.push("/service-booking")}
          />
          <ProfileMenuItem
            iconName="notifications-outline"
            title="Notifications"
            subtitle="Order updates, service alerts & offers"
            onPress={() => router.push("/notifications")}
          />
          <ProfileMenuItem
            iconName="location-outline"
            title="Delivery Address"
            subtitle={
              userProfile?.addressLine
                ? `${userProfile.addressLine}${userProfile.city ? `, ${userProfile.city}` : ""}`
                : "Add or update your saved delivery address"
            }
            onPress={() => router.push("/edit-profile")}
            isLast
          />
        </View>

        {isAuthenticated ? (
          <Pressable
            disabled={isLoggingOut}
            onPress={handleLogout}
            style={styles.logoutButton}>
            {isLoggingOut ? (
              <ActivityIndicator color={AQUAPURE_COLORS.danger} />
            ) : (
              <>
                <Ionicons
                  name="log-out-outline"
                  size={20}
                  color={AQUAPURE_COLORS.danger}
                />
                <Text style={styles.logoutText}>Logout</Text>
              </>
            )}
          </Pressable>
        ) : (
          <AnimatedButton
            title="Register as Customer"
            variant="secondary"
            onPress={() => router.push("/(auth)/register")}
            style={styles.createAccountButton}
          />
        )}
        </AnimatedFadeIn>
      </ScrollView>
    </SafeAreaView>
  );
}

interface ProfileMenuItemProps {
  iconName: keyof typeof Ionicons.glyphMap;
  title: string;
  subtitle: string;
  onPress: () => void;
  isLast?: boolean;
}

function ProfileMenuItem({
  iconName,
  title,
  subtitle,
  onPress,
  isLast = false,
}: ProfileMenuItemProps) {
  return (
    <Pressable
      onPress={onPress}
      style={[styles.menuRow, !isLast && styles.menuRowBorder]}>
      <View style={styles.menuIconWrap}>
        <Ionicons name={iconName} size={20} color={AQUAPURE_COLORS.primary} />
      </View>
      <View style={styles.menuTextCol}>
        <Text style={styles.menuTitle}>{title}</Text>
        <Text style={styles.menuSubtitle}>{subtitle}</Text>
      </View>
      <Ionicons name="chevron-forward" size={18} color={AQUAPURE_COLORS.textLight} />
    </Pressable>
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
    alignItems: "center",
    backgroundColor: AQUAPURE_COLORS.secondary,
    borderRadius: AQUAPURE_RADIUS.lg,
    padding: AQUAPURE_SPACING.lg,
    borderWidth: 1,
    borderColor: AQUAPURE_COLORS.border,
    marginBottom: AQUAPURE_SPACING.lg,
    gap: AQUAPURE_SPACING.sm,
    ...AQUAPURE_SHADOW,
  },
  profileCardCompact: {
    padding: AQUAPURE_SPACING.md,
  },
  avatarCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: AQUAPURE_COLORS.primary,
    alignItems: "center",
    justifyContent: "center",
    marginRight: AQUAPURE_SPACING.xs,
    flexShrink: 0,
  },
  profileInfo: {
    flex: 1,
    minWidth: 0,
  },
  customerName: {
    fontSize: 16,
    fontWeight: "700",
    color: AQUAPURE_COLORS.text,
  },
  customerEmail: {
    fontSize: 12,
    color: AQUAPURE_COLORS.textMuted,
    marginTop: 2,
  },
  customerPhone: {
    fontSize: 12,
    color: AQUAPURE_COLORS.textMuted,
    marginTop: 2,
  },
  roleBadge: {
    alignSelf: "flex-start",
    backgroundColor: AQUAPURE_COLORS.primaryLight,
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: AQUAPURE_RADIUS.full,
    marginTop: 6,
  },
  roleBadgeText: {
    fontSize: 11,
    fontWeight: "700",
    color: AQUAPURE_COLORS.primary,
    textTransform: "capitalize",
  },
  authButton: {
    backgroundColor: AQUAPURE_COLORS.primaryLight,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: AQUAPURE_RADIUS.full,
  },
  authButtonText: {
    fontSize: 13,
    fontWeight: "700",
    color: AQUAPURE_COLORS.primary,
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
  },
  menuRowBorder: {
    borderBottomWidth: 1,
    borderBottomColor: AQUAPURE_COLORS.border,
  },
  menuIconWrap: {
    flexShrink: 0,
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: AQUAPURE_COLORS.primaryLight,
    alignItems: "center",
    justifyContent: "center",
    marginRight: AQUAPURE_SPACING.md,
  },
  menuTextCol: {
    flex: 1,
    minWidth: 0,
  },
  menuTitle: {
    fontSize: 14,
    fontWeight: "700",
    color: AQUAPURE_COLORS.text,
  },
  menuSubtitle: {
    fontSize: 12,
    color: AQUAPURE_COLORS.textMuted,
    marginTop: 2,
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
  createAccountButton: {
    marginTop: AQUAPURE_SPACING.xl,
  },
  createAccountText: {
    fontSize: 14,
    fontWeight: "700",
    color: AQUAPURE_COLORS.secondary,
  },
});
