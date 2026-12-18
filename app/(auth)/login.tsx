/**
 * Common Sign In Screen (Customers & Dealers)
 *
 * Single Sign In screen for both customers and dealers without any role tabs.
 * After Firebase authentication succeeds, the user's actual role and dealer
 * approval status in Firestore determine which dashboard they enter.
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
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";

import {
  AnimatedButton,
  AnimatedFadeIn,
  AppPopupModal,
  useResponsiveLayout,
} from "../../components/aquapure/ResponsiveShell";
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

export default function CommonSignInScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const scrollViewRef = useRef<React.ComponentRef<typeof ScrollView> | null>(
    null
  );
  const { loginUser } = useAuth();
  const { authContainerStyle } = useResponsiveLayout();

  const [selectedPortal, setSelectedPortal] = useState<"customer" | "dealer">(
    "customer"
  );
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [popupState, setPopupState] = useState<{
    visible: boolean;
    title: string;
    message: string;
  }>({ visible: false, title: "", message: "" });

  function showSignInError(message: string) {
    setErrorMessage(message);
    setPopupState({
      visible: true,
      title: "Sign In Error",
      message,
    });
    scrollViewRef.current?.scrollTo({ y: 0, animated: true });
  }

  async function handleSignIn() {
    setErrorMessage(null);

    if (!email.trim() || !email.includes("@")) {
      showSignInError("Please enter a valid email address.");
      return;
    }

    if (password.length < 6) {
      showSignInError("Password must be at least 6 characters.");
      return;
    }

    setIsSubmitting(true);
    try {
      await loginUser(email, password, selectedPortal);
      // RoleBasedNavigationGuard in app/_layout.tsx performs the single redirect
      // based on verified Firestore role and dealer approval status.
    } catch (error) {
      logFirebaseOperationError("UI SignIn", error);
      showSignInError(getFriendlyFirebaseErrorMessage(error));
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={["top", "bottom"]}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={styles.screen}>
        <ScrollView
          ref={scrollViewRef}
          contentContainerStyle={[
            styles.scrollContainer,
            { paddingBottom: AQUAPURE_SPACING.xxl + insets.bottom },
          ]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}>
          <AnimatedFadeIn style={authContainerStyle}>
          {/* AquaPure Brand Header */}
          <View style={styles.brandHeader}>
            <View style={styles.brandBadge}>
              <Ionicons name="sparkles-outline" size={13} color={AQUAPURE_COLORS.primary} />
              <Text style={styles.brandBadgeText}>AQUAPURE ACCOUNT</Text>
            </View>
            <View style={styles.iconCircle}>
              <Ionicons name="water" size={34} color={AQUAPURE_COLORS.secondary} />
            </View>
            <Text style={styles.title}>
              {selectedPortal === "dealer" ? "Dealer Portal Sign In" : "Customer Sign In"}
            </Text>
            <Text style={styles.subtitle}>
              {selectedPortal === "dealer"
                ? "Sign in with your approved AquaPure Dealer account"
                : "Sign in with your AquaPure Customer account"}
            </Text>
          </View>

          <View style={styles.portalSwitchRow}>
            <Pressable
              onPress={() => {
                setSelectedPortal("customer");
                setErrorMessage(null);
              }}
              style={[
                styles.portalSwitchTab,
                selectedPortal === "customer" && styles.portalSwitchTabActive,
              ]}>
              <Ionicons
                name="person-outline"
                size={16}
                color={
                  selectedPortal === "customer"
                    ? AQUAPURE_COLORS.secondary
                    : AQUAPURE_COLORS.textMuted
                }
              />
              <Text
                style={[
                  styles.portalSwitchText,
                  selectedPortal === "customer" && styles.portalSwitchTextActive,
                ]}>
                Customer Login
              </Text>
            </Pressable>

            <Pressable
              onPress={() => {
                setSelectedPortal("dealer");
                setErrorMessage(null);
              }}
              style={[
                styles.portalSwitchTab,
                selectedPortal === "dealer" && styles.portalSwitchTabDealerActive,
              ]}>
              <Ionicons
                name="briefcase-outline"
                size={16}
                color={
                  selectedPortal === "dealer"
                    ? AQUAPURE_COLORS.secondary
                    : AQUAPURE_COLORS.textMuted
                }
              />
              <Text
                style={[
                  styles.portalSwitchText,
                  selectedPortal === "dealer" && styles.portalSwitchTextActive,
                ]}>
                Dealer Login
              </Text>
            </Pressable>
          </View>

          {!isFirebaseConfigured ? (
            <View style={styles.configWarningBanner}>
              <Ionicons
                name="warning-outline"
                size={18}
                color={AQUAPURE_COLORS.warning}
              />
              <Text style={styles.configWarningText}>
                Firebase keys are missing or placeholders. Add your
                EXPO_PUBLIC_FIREBASE_* config to the root .env file and restart Expo
                with -c so users save to Firebase Authentication.
              </Text>
            </View>
          ) : null}

          {/* Primary Sign In Card */}
          <View style={styles.formCard}>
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

            <Text style={styles.fieldLabel}>Email Address</Text>
            <View style={styles.inputBox}>
              <Ionicons
                name="mail-outline"
                size={18}
                color={AQUAPURE_COLORS.textMuted}
              />
              <TextInput
                value={email}
                onChangeText={setEmail}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                placeholder="name@example.com"
                placeholderTextColor={AQUAPURE_COLORS.textLight}
                style={styles.input}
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
                secureTextEntry={!showPassword}
                placeholder="Enter your password"
                placeholderTextColor={AQUAPURE_COLORS.textLight}
                style={styles.input}
              />
              <Pressable
                hitSlop={8}
                onPress={() => setShowPassword((prev) => !prev)}>
                <Ionicons
                  name={showPassword ? "eye-off-outline" : "eye-outline"}
                  size={20}
                  color={AQUAPURE_COLORS.textMuted}
                />
              </Pressable>
            </View>

            <Pressable
              onPress={() => router.push("/(auth)/forgot-password")}
              style={styles.forgotLinkWrap}>
              <Text style={styles.linkText}>Forgot Password?</Text>
            </Pressable>

            <AnimatedButton
              title={selectedPortal === "dealer" ? "Sign In as Dealer" : "Sign In as Customer"}
              variant="primary"
              loading={isSubmitting}
              onPress={handleSignIn}
              leftIcon={
                <Ionicons
                  name="arrow-forward"
                  size={18}
                  color={AQUAPURE_COLORS.secondary}
                />
              }
            />

            {selectedPortal === "customer" ? (
              <>
                <View style={styles.dividerRow}>
                  <View style={styles.dividerLine} />
                  <Text style={styles.dividerText}>OR</Text>
                  <View style={styles.dividerLine} />
                </View>

                <AnimatedButton
                  title="Continue as Guest"
                  variant="secondary"
                  disabled={isSubmitting}
                  onPress={() => router.replace("/(tabs)")}
                  leftIcon={
                    <Ionicons
                      name="storefront-outline"
                      size={18}
                      color={AQUAPURE_COLORS.primary}
                    />
                  }
                />
              </>
            ) : null}
          </View>

          {/* Portal-Specific Account Creation Option */}
          <View style={styles.accountSectionHeader}>
            <Text style={styles.accountSectionTitle}>
              {selectedPortal === "dealer" ? "New Dealer Partner?" : "New to AquaPure?"}
            </Text>
            <Text style={styles.accountSectionSubtitle}>
              {selectedPortal === "dealer"
                ? "Apply separately for a Dealer Wholesale account"
                : "Create a Customer account to shop purifiers & book service"}
            </Text>
          </View>

          <View style={styles.accountOptionsCard}>
            {selectedPortal === "customer" ? (
              <Pressable
                onPress={() => router.push("/(auth)/register")}
                style={({ pressed }) => [
                  styles.optionRow,
                  pressed && styles.optionRowPressed,
                ]}>
                <View style={styles.optionIconWrap}>
                  <Ionicons
                    name="person-add-outline"
                    size={20}
                    color={AQUAPURE_COLORS.primary}
                  />
                </View>
                <View style={styles.optionTextCol}>
                  <Text style={styles.optionTitle}>Register as Customer</Text>
                  <Text style={styles.optionSubtitle}>
                    Buy purifiers, spares & book home service
                  </Text>
                </View>
                <Ionicons
                  name="chevron-forward"
                  size={18}
                  color={AQUAPURE_COLORS.textMuted}
                />
              </Pressable>
            ) : (
              <Pressable
                onPress={() => router.push("/(auth)/dealer-apply")}
                style={({ pressed }) => [
                  styles.optionRow,
                  pressed && styles.optionRowPressed,
                ]}>
                <View style={styles.optionIconWrap}>
                  <Ionicons
                    name="briefcase-outline"
                    size={20}
                    color={AQUAPURE_COLORS.primary}
                  />
                </View>
                <View style={styles.optionTextCol}>
                  <Text style={styles.optionTitle}>Apply as Dealer</Text>
                  <Text style={styles.optionSubtitle}>
                    Wholesale pricing & bulk order portal access
                  </Text>
                </View>
                <Ionicons
                  name="chevron-forward"
                  size={18}
                  color={AQUAPURE_COLORS.textMuted}
                />
              </Pressable>
            )}
          </View>
          </AnimatedFadeIn>
        </ScrollView>
      </KeyboardAvoidingView>

      <AppPopupModal
        visible={popupState.visible}
        title={popupState.title}
        message={popupState.message}
        variant="error"
        onClose={() => setPopupState((prev) => ({ ...prev, visible: false }))}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: AQUAPURE_COLORS.background,
  },
  screen: {
    flex: 1,
    backgroundColor: AQUAPURE_COLORS.background,
  },
  scrollContainer: {
    flexGrow: 1,
    justifyContent: "center",
    paddingHorizontal: AQUAPURE_SPACING.xl,
    paddingTop: AQUAPURE_SPACING.lg,
    paddingBottom: AQUAPURE_SPACING.xxl,
  },
  brandHeader: {
    alignItems: "center",
    marginBottom: AQUAPURE_SPACING.xl,
  },
  brandBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: AQUAPURE_COLORS.primaryLight,
    paddingHorizontal: AQUAPURE_SPACING.md,
    paddingVertical: 5,
    borderRadius: AQUAPURE_RADIUS.full,
    marginBottom: AQUAPURE_SPACING.md,
  },
  brandBadgeText: {
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 0.8,
    color: AQUAPURE_COLORS.primary,
  },
  iconCircle: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: AQUAPURE_COLORS.primary,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: AQUAPURE_SPACING.md,
    ...AQUAPURE_SHADOW,
  },
  title: {
    fontSize: 26,
    fontWeight: "800",
    color: AQUAPURE_COLORS.text,
  },
  subtitle: {
    fontSize: 13,
    color: AQUAPURE_COLORS.textMuted,
    marginTop: 6,
    textAlign: "center",
    lineHeight: 19,
    paddingHorizontal: AQUAPURE_SPACING.sm,
  },
  formCard: {
    backgroundColor: AQUAPURE_COLORS.secondary,
    borderRadius: AQUAPURE_RADIUS.lg,
    padding: AQUAPURE_SPACING.xl,
    borderWidth: 1,
    borderColor: AQUAPURE_COLORS.border,
    ...AQUAPURE_SHADOW,
  },
  portalSwitchRow: {
    flexDirection: "row",
    backgroundColor: AQUAPURE_COLORS.secondary,
    borderRadius: AQUAPURE_RADIUS.md,
    borderWidth: 1,
    borderColor: AQUAPURE_COLORS.border,
    padding: 4,
    marginBottom: AQUAPURE_SPACING.md,
    gap: 6,
  },
  portalSwitchTab: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 10,
    borderRadius: AQUAPURE_RADIUS.sm,
  },
  portalSwitchTabActive: {
    backgroundColor: AQUAPURE_COLORS.primary,
  },
  portalSwitchTabDealerActive: {
    backgroundColor: AQUAPURE_COLORS.primaryDark,
  },
  portalSwitchText: {
    fontSize: 13,
    fontWeight: "700",
    color: AQUAPURE_COLORS.textMuted,
  },
  portalSwitchTextActive: {
    color: AQUAPURE_COLORS.secondary,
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
    borderRadius: AQUAPURE_RADIUS.md,
    padding: AQUAPURE_SPACING.md,
    marginBottom: AQUAPURE_SPACING.md,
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
    height: 48,
    gap: AQUAPURE_SPACING.sm,
  },
  input: {
    flex: 1,
    fontSize: 14,
    color: AQUAPURE_COLORS.text,
  },
  forgotLinkWrap: {
    alignSelf: "flex-end",
    marginTop: AQUAPURE_SPACING.sm,
    marginBottom: AQUAPURE_SPACING.lg,
    paddingVertical: 2,
  },
  linkText: {
    fontSize: 13,
    fontWeight: "600",
    color: AQUAPURE_COLORS.primary,
  },
  primaryButton: {
    backgroundColor: AQUAPURE_COLORS.primary,
    borderRadius: AQUAPURE_RADIUS.md,
    height: 50,
    alignItems: "center",
    justifyContent: "center",
  },
  primaryBtnContent: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  buttonPressed: {
    opacity: 0.88,
  },
  buttonDisabled: {
    opacity: 0.7,
  },
  primaryButtonText: {
    color: AQUAPURE_COLORS.secondary,
    fontSize: 15,
    fontWeight: "700",
  },
  dividerRow: {
    flexDirection: "row",
    alignItems: "center",
    marginVertical: AQUAPURE_SPACING.lg,
    gap: AQUAPURE_SPACING.md,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: AQUAPURE_COLORS.border,
  },
  dividerText: {
    fontSize: 11,
    fontWeight: "700",
    color: AQUAPURE_COLORS.textLight,
    letterSpacing: 1,
  },
  secondaryButton: {
    flexDirection: "row",
    gap: AQUAPURE_SPACING.sm,
    borderRadius: AQUAPURE_RADIUS.md,
    height: 46,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: AQUAPURE_COLORS.primary,
    backgroundColor: AQUAPURE_COLORS.primaryLight,
  },
  secondaryButtonText: {
    color: AQUAPURE_COLORS.primary,
    fontSize: 14,
    fontWeight: "700",
  },
  accountSectionHeader: {
    marginTop: AQUAPURE_SPACING.xl,
    marginBottom: AQUAPURE_SPACING.sm,
    paddingHorizontal: 2,
  },
  accountSectionTitle: {
    fontSize: 15,
    fontWeight: "700",
    color: AQUAPURE_COLORS.text,
  },
  accountSectionSubtitle: {
    fontSize: 12,
    color: AQUAPURE_COLORS.textMuted,
    marginTop: 2,
  },
  accountOptionsCard: {
    backgroundColor: AQUAPURE_COLORS.secondary,
    borderRadius: AQUAPURE_RADIUS.lg,
    borderWidth: 1,
    borderColor: AQUAPURE_COLORS.border,
    overflow: "hidden",
    ...AQUAPURE_SHADOW,
  },
  optionRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: AQUAPURE_SPACING.lg,
    paddingVertical: AQUAPURE_SPACING.md,
  },
  optionRowPressed: {
    backgroundColor: AQUAPURE_COLORS.background,
  },
  optionDivider: {
    height: 1,
    backgroundColor: AQUAPURE_COLORS.border,
    marginHorizontal: AQUAPURE_SPACING.lg,
  },
  optionIconWrap: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: AQUAPURE_COLORS.primaryLight,
    alignItems: "center",
    justifyContent: "center",
    marginRight: AQUAPURE_SPACING.md,
  },
  optionTextCol: {
    flex: 1,
    paddingRight: AQUAPURE_SPACING.sm,
  },
  optionTitle: {
    fontSize: 14,
    fontWeight: "700",
    color: AQUAPURE_COLORS.text,
  },
  optionSubtitle: {
    fontSize: 12,
    color: AQUAPURE_COLORS.textMuted,
    marginTop: 2,
  },
});
