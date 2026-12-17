/**
 * Apply as Dealer Screen
 *
 * Collects dealer business details, creates a Firebase Auth account,
 * writes the user profile to `users/{uid}` (role: "dealer", dealerStatus: "pending"),
 * and submits the dealer application to `dealerApplications/{uid}`.
 */

import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React, { useRef, useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import {
  AnimatedButton,
  AnimatedFadeIn,
  AppPopupModal,
  useResponsiveLayout,
} from "../../components/aquapure/ResponsiveShell";
import { AddressSearchPicker } from "../../components/aquapure/AddressSearchPicker";
import {
  AQUAPURE_COLORS,
  AQUAPURE_RADIUS,
  AQUAPURE_SHADOW,
  AQUAPURE_SPACING,
} from "../../constants/aquapureTheme";
import { useAuth } from "../../context/AuthContext";
import { isFirebaseConfigured } from "../../services/firebaseConfig";
import { getFriendlyFirebaseErrorMessage } from "../../services/firebaseErrorHelper";
import { logFirebaseOperationError } from "../../services/authService";
import { formatOpenStreetMapFullAddress } from "../../services/locationService";
import {
  sanitizeNameInput,
  sanitizePhoneInput,
  validateEmailAddress,
  validatePersonName,
  validatePhoneNumber,
} from "../../services/validationHelper";

export default function ApplyAsDealerScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const scrollViewRef = useRef<React.ComponentRef<typeof ScrollView> | null>(
    null
  );
  const { applyAsDealer } = useAuth();
  const { authContainerStyle } = useResponsiveLayout();

  const [dealerName, setDealerName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [businessName, setBusinessName] = useState("");
  const [businessAddress, setBusinessAddress] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [popupState, setPopupState] = useState<{
    visible: boolean;
    title: string;
    message: string;
    variant: "success" | "error";
    navigateOnClose?: boolean;
  }>({
    visible: false,
    title: "",
    message: "",
    variant: "error",
  });

  function showFormError(message: string) {
    setErrorMessage(message);
    setPopupState({
      visible: true,
      title: "Application Error",
      message,
      variant: "error",
    });
    scrollViewRef.current?.scrollTo({ y: 0, animated: true });
  }

  async function handleSubmitDealerApplication() {
    setErrorMessage(null);

    const nameError = validatePersonName(dealerName, "Dealer name");
    if (nameError) {
      showFormError(nameError);
      return;
    }

    const emailError = validateEmailAddress(email);
    if (emailError) {
      showFormError(emailError);
      return;
    }

    const phoneError = validatePhoneNumber(phone);
    if (phoneError) {
      showFormError(phoneError);
      return;
    }

    if (!businessName.trim()) {
      showFormError("Please enter your business or shop name.");
      return;
    }

    if (!businessAddress.trim()) {
      showFormError("Please enter your complete business address.");
      return;
    }

    if (password.length < 6) {
      showFormError("Password must be at least 6 characters long.");
      return;
    }

    if (password !== confirmPassword) {
      showFormError("Passwords do not match.");
      return;
    }

    setIsSubmitting(true);
    try {
      await applyAsDealer({
        dealerName,
        email,
        phone,
        businessName,
        businessAddress,
        password,
      });

      setPopupState({
        visible: true,
        title: "Application Submitted",
        message:
          "Your dealer application has been submitted. Please wait for admin approval.",
        variant: "success",
        navigateOnClose: true,
      });
    } catch (error) {
      logFirebaseOperationError("UI DealerApply", error);
      showFormError(getFriendlyFirebaseErrorMessage(error));
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      style={styles.screen}>
      <ScrollView
        ref={scrollViewRef}
        contentContainerStyle={[
          styles.scrollContainer,
          { paddingBottom: 40 + insets.bottom },
        ]}
        keyboardShouldPersistTaps="handled">
        <AnimatedFadeIn style={authContainerStyle}>
        <Text style={styles.title}>Apply as AquaPure Dealer</Text>
        <Text style={styles.subtitle}>
          Submit your business details for wholesale pricing and bulk order access.
        </Text>

        <View style={styles.formCard}>
          {!isFirebaseConfigured ? (
            <View style={styles.configWarningBanner}>
              <Ionicons
                name="warning-outline"
                size={18}
                color={AQUAPURE_COLORS.warning}
              />
              <Text style={styles.configWarningText}>
                Firebase keys are missing or placeholders. Add your EXPO_PUBLIC_FIREBASE_*
                config in the root .env file and restart Expo with -c to save dealer
                applications.
              </Text>
            </View>
          ) : null}

          {errorMessage ? (
            <View style={styles.errorBanner}>
              <Ionicons
                name="alert-circle-outline"
                size={18}
                color={AQUAPURE_COLORS.danger}
              />
              <Text style={styles.errorText}>{errorMessage}</Text>
            </View>
          ) : null}

          <Text style={styles.fieldLabel}>Dealer Name</Text>
          <View style={styles.inputBox}>
            <Ionicons name="person-outline" size={18} color={AQUAPURE_COLORS.textMuted} />
            <TextInput
              value={dealerName}
              onChangeText={(text) => setDealerName(sanitizeNameInput(text))}
              placeholder="Rajesh Verma"
              placeholderTextColor={AQUAPURE_COLORS.textLight}
              style={styles.input}
            />
          </View>

          <Text style={styles.fieldLabel}>Email</Text>
          <View style={styles.inputBox}>
            <Ionicons name="mail-outline" size={18} color={AQUAPURE_COLORS.textMuted} />
            <TextInput
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
              placeholder="dealer@company.com"
              placeholderTextColor={AQUAPURE_COLORS.textLight}
              style={styles.input}
            />
          </View>

          <Text style={styles.fieldLabel}>Phone Number</Text>
          <View style={styles.inputBox}>
            <Ionicons name="call-outline" size={18} color={AQUAPURE_COLORS.textMuted} />
            <TextInput
              value={phone}
              onChangeText={(text) => setPhone(sanitizePhoneInput(text))}
              keyboardType="phone-pad"
              maxLength={10}
              placeholder="9876543210"
              placeholderTextColor={AQUAPURE_COLORS.textLight}
              style={styles.input}
            />
          </View>

          <Text style={styles.fieldLabel}>Business Name</Text>
          <View style={styles.inputBox}>
            <Ionicons
              name="business-outline"
              size={18}
              color={AQUAPURE_COLORS.textMuted}
            />
            <TextInput
              value={businessName}
              onChangeText={setBusinessName}
              placeholder="Aqua Solutions Enterprises"
              placeholderTextColor={AQUAPURE_COLORS.textLight}
              style={styles.input}
            />
          </View>

          <Text style={styles.fieldLabel}>Business Address</Text>
          <AddressSearchPicker
            title="Auto-Fill Business Address (OpenStreetMap)"
            onSelectAddress={(selectedLocation) => {
              const formatted = formatOpenStreetMapFullAddress(selectedLocation);
              setBusinessAddress(formatted || selectedLocation.displayName);
            }}
          />
          <View style={[styles.inputBox, styles.multilineBox]}>
            <Ionicons
              name="location-outline"
              size={18}
              color={AQUAPURE_COLORS.textMuted}
              style={styles.multilineIcon}
            />
            <TextInput
              value={businessAddress}
              onChangeText={setBusinessAddress}
              multiline
              placeholder="Shop no, market road, city, state, pincode"
              placeholderTextColor={AQUAPURE_COLORS.textLight}
              style={[styles.input, styles.multilineInput]}
            />
          </View>

          <Text style={styles.fieldLabel}>Password</Text>
          <View style={styles.inputBox}>
            <Ionicons
              name="lock-closed-outline"
              size={18}
              color={AQUAPURE_COLORS.textMuted}
            />
            <TextInput
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              placeholder="Minimum 6 characters"
              placeholderTextColor={AQUAPURE_COLORS.textLight}
              style={styles.input}
            />
          </View>

          <Text style={styles.fieldLabel}>Confirm Password</Text>
          <View style={styles.inputBox}>
            <Ionicons
              name="shield-checkmark-outline"
              size={18}
              color={AQUAPURE_COLORS.textMuted}
            />
            <TextInput
              value={confirmPassword}
              onChangeText={setConfirmPassword}
              secureTextEntry
              placeholder="Re-enter password"
              placeholderTextColor={AQUAPURE_COLORS.textLight}
              style={styles.input}
            />
          </View>

          <AnimatedButton
            title="Submit Dealer Application"
            variant="primary"
            loading={isSubmitting}
            onPress={handleSubmitDealerApplication}
            style={styles.primaryButton}
          />
        </View>

        <View style={styles.bottomRow}>
          <Text style={styles.bottomMuted}>Already applied or registered? </Text>
          <Pressable onPress={() => router.replace("/(auth)/login")}>
            <Text style={styles.linkText}>Sign In</Text>
          </Pressable>
        </View>
        </AnimatedFadeIn>
      </ScrollView>

      <AppPopupModal
        visible={popupState.visible}
        title={popupState.title}
        message={popupState.message}
        variant={popupState.variant}
        onClose={() => {
          const shouldNavigate = popupState.navigateOnClose;
          setPopupState((prev) => ({
            ...prev,
            visible: false,
            navigateOnClose: false,
          }));
          if (shouldNavigate) {
            router.replace("/(dealer)/pending");
          }
        }}
      />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: AQUAPURE_COLORS.background,
  },
  scrollContainer: {
    padding: AQUAPURE_SPACING.xl,
    paddingBottom: 40,
  },
  title: {
    fontSize: 22,
    fontWeight: "700",
    color: AQUAPURE_COLORS.text,
  },
  subtitle: {
    fontSize: 13,
    color: AQUAPURE_COLORS.textMuted,
    marginTop: 4,
    marginBottom: AQUAPURE_SPACING.lg,
    lineHeight: 19,
  },
  formCard: {
    backgroundColor: AQUAPURE_COLORS.secondary,
    borderRadius: AQUAPURE_RADIUS.lg,
    padding: AQUAPURE_SPACING.xl,
    borderWidth: 1,
    borderColor: AQUAPURE_COLORS.border,
    ...AQUAPURE_SHADOW,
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
  configWarningBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: AQUAPURE_SPACING.sm,
    backgroundColor: AQUAPURE_COLORS.warningBackground,
    borderWidth: 1,
    borderColor: AQUAPURE_COLORS.warning,
    borderRadius: AQUAPURE_RADIUS.sm,
    padding: AQUAPURE_SPACING.md,
    marginBottom: AQUAPURE_SPACING.sm,
  },
  configWarningText: {
    flex: 1,
    fontSize: 12,
    color: AQUAPURE_COLORS.text,
    lineHeight: 17,
  },
  fieldLabel: {
    fontSize: 13,
    fontWeight: "600",
    color: AQUAPURE_COLORS.text,
    marginBottom: 6,
    marginTop: AQUAPURE_SPACING.md,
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
  multilineBox: {
    height: 80,
    alignItems: "flex-start",
    paddingTop: 10,
  },
  multilineIcon: {
    marginTop: 2,
  },
  input: {
    flex: 1,
    fontSize: 14,
    color: AQUAPURE_COLORS.text,
  },
  multilineInput: {
    height: 60,
    textAlignVertical: "top",
  },
  primaryButton: {
    marginTop: AQUAPURE_SPACING.xl,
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
  bottomRow: {
    flexDirection: "row",
    justifyContent: "center",
    marginTop: AQUAPURE_SPACING.xl,
  },
  bottomMuted: {
    fontSize: 13,
    color: AQUAPURE_COLORS.textMuted,
  },
  linkText: {
    fontSize: 13,
    fontWeight: "600",
    color: AQUAPURE_COLORS.primary,
  },
});
