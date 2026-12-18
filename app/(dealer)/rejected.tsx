/**
 * Dealer Application Rejected Screen
 *
 * Shown to dealers whose application was rejected by an administrator.
 * Blocks all wholesale catalog and bulk ordering features.
 */

import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React, { useEffect, useState } from "react";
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
import { useAuth } from "../../context/AuthContext";
import { fetchDealerApplicationByUid } from "../../services/dealerService";
import { getFriendlyFirebaseErrorMessage } from "../../services/firebaseErrorHelper";

export default function DealerRejectedScreen() {
  const router = useRouter();
  const { authContainerStyle } = useResponsiveLayout();
  const { userProfile, refreshUserProfile, logoutUser } = useAuth();
  const [rejectionReason, setRejectionReason] = useState<string | null>(null);
  const [isChecking, setIsChecking] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  useEffect(() => {
    if (!userProfile?.uid) return;
    fetchDealerApplicationByUid(userProfile.uid)
      .then((application) => {
        if (application?.rejectionReason) {
          setRejectionReason(application.rejectionReason);
        }
      })
      .catch(() => {});
  }, [userProfile?.uid]);

  async function handleRefreshStatus() {
    setIsChecking(true);
    try {
      const updated = await refreshUserProfile();
      if (updated?.dealerStatus === "approved") {
        router.replace("/(dealer)/portal");
        return;
      }
      if (updated?.dealerStatus === "pending") {
        router.replace("/(dealer)/pending");
        return;
      }
      Alert.alert(
        "Application Rejected",
        "Your dealership application remains rejected. Please contact AquaPure support for details."
      );
    } catch (error) {
      Alert.alert("Error", getFriendlyFirebaseErrorMessage(error));
    } finally {
      setIsChecking(false);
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

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <AnimatedFadeIn style={[styles.card, authContainerStyle]}>
        <View style={styles.iconCircle}>
          <Ionicons name="close-circle-outline" size={44} color={AQUAPURE_COLORS.danger} />
        </View>

        <View style={styles.statusPill}>
          <Text style={styles.statusPillText}>APPLICATION REJECTED</Text>
        </View>

        <Text style={styles.title}>Dealership Request Not Approved</Text>
        <Text style={styles.subtitle}>
          Your dealer application could not be approved at this time, so wholesale bulk
          ordering is disabled for this account.
        </Text>

        {rejectionReason ? (
          <View style={styles.reasonBox}>
            <Text style={styles.reasonTitle}>Admin Note</Text>
            <Text style={styles.reasonText}>{rejectionReason}</Text>
          </View>
        ) : null}

        <AnimatedButton
          title="Refresh Status"
          variant="secondary"
          loading={isChecking}
          onPress={handleRefreshStatus}
          style={styles.refreshButton}
        />

        <Pressable
          disabled={isLoggingOut}
          onPress={handleLogout}
          style={styles.logoutButton}>
          {isLoggingOut ? (
            <ActivityIndicator color={AQUAPURE_COLORS.secondary} />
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
    backgroundColor: AQUAPURE_COLORS.dangerBackground,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: AQUAPURE_SPACING.md,
  },
  statusPill: {
    backgroundColor: AQUAPURE_COLORS.dangerBackground,
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: AQUAPURE_RADIUS.full,
    marginBottom: AQUAPURE_SPACING.md,
  },
  statusPillText: {
    fontSize: 11,
    fontWeight: "700",
    color: AQUAPURE_COLORS.danger,
  },
  title: {
    fontSize: 20,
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
  reasonBox: {
    width: "100%",
    backgroundColor: AQUAPURE_COLORS.dangerBackground,
    borderRadius: AQUAPURE_RADIUS.md,
    padding: AQUAPURE_SPACING.md,
    marginTop: AQUAPURE_SPACING.lg,
  },
  reasonTitle: {
    fontSize: 12,
    fontWeight: "700",
    color: AQUAPURE_COLORS.danger,
  },
  reasonText: {
    fontSize: 13,
    color: AQUAPURE_COLORS.text,
    marginTop: 4,
  },
  refreshButton: {
    width: "100%",
    height: 46,
    borderWidth: 1,
    borderColor: AQUAPURE_COLORS.primary,
    borderRadius: AQUAPURE_RADIUS.md,
    alignItems: "center",
    justifyContent: "center",
    marginTop: AQUAPURE_SPACING.xl,
  },
  refreshButtonText: {
    color: AQUAPURE_COLORS.primary,
    fontSize: 14,
    fontWeight: "700",
  },
  logoutButton: {
    width: "100%",
    height: 48,
    backgroundColor: AQUAPURE_COLORS.danger,
    borderRadius: AQUAPURE_RADIUS.md,
    alignItems: "center",
    justifyContent: "center",
    marginTop: AQUAPURE_SPACING.md,
  },
  logoutText: {
    color: AQUAPURE_COLORS.secondary,
    fontSize: 15,
    fontWeight: "700",
  },
});
