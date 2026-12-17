/**
 * Forgot Password Screen (Firebase Password Reset)
 *
 * Sends a password reset email through Firebase Auth with loading and error feedback.
 */

import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React, { useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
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
import { getFriendlyFirebaseErrorMessage } from "../../services/firebaseErrorHelper";

export default function ForgotPasswordScreen() {
  const router = useRouter();
  const { sendPasswordReset } = useAuth();
  const { authContainerStyle } = useResponsiveLayout();

  const [recoveryEmail, setRecoveryEmail] = useState("");
  const [isSendingReset, setIsSendingReset] = useState(false);
  const [isResetSent, setIsResetSent] = useState(false);
  const [resetErrorMessage, setResetErrorMessage] = useState<string | null>(null);

  async function handleSendResetEmail() {
    setResetErrorMessage(null);
    setIsResetSent(false);

    if (!recoveryEmail.trim() || !recoveryEmail.includes("@")) {
      setResetErrorMessage("Please enter a valid registered email address.");
      return;
    }

    setIsSendingReset(true);
    try {
      await sendPasswordReset(recoveryEmail);
      setIsResetSent(true);
    } catch (error) {
      setResetErrorMessage(getFriendlyFirebaseErrorMessage(error));
    } finally {
      setIsSendingReset(false);
    }
  }

  return (
    <View style={styles.screen}>
      <AnimatedFadeIn style={[styles.card, authContainerStyle]}>
        <View style={styles.iconCircle}>
          <Ionicons name="key-outline" size={28} color={AQUAPURE_COLORS.primary} />
        </View>

        <Text style={styles.title}>Reset Your Password</Text>
        <Text style={styles.subtitle}>
          Enter your registered email address and we will send password reset instructions.
        </Text>

        {resetErrorMessage ? (
          <View style={styles.errorBanner}>
            <Ionicons
              name="alert-circle-outline"
              size={18}
              color={AQUAPURE_COLORS.danger}
            />
            <Text style={styles.errorText}>{resetErrorMessage}</Text>
          </View>
        ) : null}

        <Text style={styles.fieldLabel}>Registered Email</Text>
        <View style={styles.inputBox}>
          <Ionicons name="mail-outline" size={18} color={AQUAPURE_COLORS.textMuted} />
          <TextInput
            value={recoveryEmail}
            onChangeText={setRecoveryEmail}
            keyboardType="email-address"
            autoCapitalize="none"
            placeholder="name@example.com"
            placeholderTextColor={AQUAPURE_COLORS.textLight}
            style={styles.input}
          />
        </View>

        {isResetSent ? (
          <View style={styles.successBanner}>
            <Ionicons name="checkmark-circle" size={18} color={AQUAPURE_COLORS.success} />
            <Text style={styles.successText}>
              Password reset email sent to {recoveryEmail}. Check your inbox or spam folder.
            </Text>
          </View>
        ) : null}

        <AnimatedButton
          title="Send Reset Link"
          variant="primary"
          loading={isSendingReset}
          onPress={handleSendResetEmail}
          style={styles.primaryButton}
        />

        <AnimatedButton
          title="Back to Sign In"
          variant="secondary"
          onPress={() => router.back()}
          style={styles.backButton}
        />
      </AnimatedFadeIn>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: AQUAPURE_COLORS.background,
    padding: AQUAPURE_SPACING.xl,
    justifyContent: "center",
  },
  card: {
    backgroundColor: AQUAPURE_COLORS.secondary,
    borderRadius: AQUAPURE_RADIUS.lg,
    padding: AQUAPURE_SPACING.xl,
    borderWidth: 1,
    borderColor: AQUAPURE_COLORS.border,
    ...AQUAPURE_SHADOW,
  },
  iconCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: AQUAPURE_COLORS.primaryLight,
    alignItems: "center",
    justifyContent: "center",
    alignSelf: "center",
    marginBottom: AQUAPURE_SPACING.md,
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
    marginTop: 6,
    marginBottom: AQUAPURE_SPACING.lg,
    lineHeight: 19,
  },
  errorBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: AQUAPURE_SPACING.sm,
    backgroundColor: AQUAPURE_COLORS.dangerBackground,
    borderRadius: AQUAPURE_RADIUS.sm,
    padding: AQUAPURE_SPACING.md,
    marginBottom: AQUAPURE_SPACING.sm,
  },
  errorText: {
    flex: 1,
    fontSize: 12,
    color: AQUAPURE_COLORS.danger,
    fontWeight: "600",
    lineHeight: 17,
  },
  fieldLabel: {
    fontSize: 13,
    fontWeight: "600",
    color: AQUAPURE_COLORS.text,
    marginBottom: 6,
  },
  inputBox: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: AQUAPURE_COLORS.background,
    borderWidth: 1,
    borderColor: AQUAPURE_COLORS.border,
    borderRadius: AQUAPURE_RADIUS.md,
    paddingHorizontal: AQUAPURE_SPACING.md,
    height: 46,
    gap: AQUAPURE_SPACING.sm,
  },
  input: {
    flex: 1,
    fontSize: 14,
    color: AQUAPURE_COLORS.text,
  },
  successBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: AQUAPURE_SPACING.sm,
    backgroundColor: AQUAPURE_COLORS.successBackground,
    borderRadius: AQUAPURE_RADIUS.sm,
    padding: AQUAPURE_SPACING.md,
    marginTop: AQUAPURE_SPACING.md,
  },
  successText: {
    flex: 1,
    fontSize: 12,
    color: AQUAPURE_COLORS.text,
    lineHeight: 17,
  },
  primaryButton: {
    marginTop: AQUAPURE_SPACING.lg,
    backgroundColor: AQUAPURE_COLORS.primary,
    borderRadius: AQUAPURE_RADIUS.md,
    height: 48,
    alignItems: "center",
    justifyContent: "center",
  },
  buttonDisabled: {
    opacity: 0.7,
  },
  primaryButtonText: {
    color: AQUAPURE_COLORS.secondary,
    fontSize: 15,
    fontWeight: "700",
  },
  backButton: {
    marginTop: AQUAPURE_SPACING.md,
    alignItems: "center",
    paddingVertical: 8,
  },
  backButtonText: {
    fontSize: 13,
    fontWeight: "600",
    color: AQUAPURE_COLORS.primary,
  },
});
