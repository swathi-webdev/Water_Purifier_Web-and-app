/**
 * Edit Profile & Delivery Address Screen (Stage 4)
 *
 * Allows signed-in customers to update their Full Name, Phone Number,
 * and saved Delivery Address in Firestore `users/{uid}` safely.
 */

import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect, useRouter } from "expo-router";
import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";

import { AddressSearchPicker } from "../components/aquapure/AddressSearchPicker";
import {
  AnimatedButton,
  AnimatedFadeIn,
  AppPopupModal,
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
import { updateCustomerProfileDetails } from "../services/authService";
import { getFriendlyFirebaseErrorMessage } from "../services/firebaseErrorHelper";
import { fetchCustomerOrdersFromFirestore } from "../services/orderService";
import { fetchCustomerServiceRequests } from "../services/serviceRequestService";
import {
  sanitizeNameInput,
  sanitizePhoneInput,
  sanitizePincodeInput,
  validatePersonName,
  validatePhoneNumber,
  validatePincode,
} from "../services/validationHelper";

type ProfileFieldKey =
  | "fullName"
  | "phone"
  | "businessName"
  | "city"
  | "state"
  | "pincode";

function isGenericPlaceholderName(name: string): boolean {
  const normalized = name.trim().toLowerCase();
  return (
    !normalized ||
    normalized === "aquapure customer" ||
    normalized === "aquapure user" ||
    normalized === "customer"
  );
}

export default function EditProfileScreen() {
  const router = useRouter();
  const scrollViewRef = useRef<React.ComponentRef<typeof ScrollView> | null>(
    null
  );
  const insets = useSafeAreaInsets();
  const { narrowContainerStyle } = useResponsiveLayout();
  const { currentUser, userProfile, isAuthenticated, refreshUserProfile } =
    useAuth();
  const userProfileRef = useRef(userProfile);
  userProfileRef.current = userProfile;
  const refreshUserProfileRef = useRef(refreshUserProfile);
  refreshUserProfileRef.current = refreshUserProfile;

  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [businessName, setBusinessName] = useState("");
  const [gstNumber, setGstNumber] = useState("");
  const [addressLine, setAddressLine] = useState("");
  const isDealer = userProfile?.role === "dealer";
  const [city, setCity] = useState("");
  const [stateName, setStateName] = useState("");
  const [pincode, setPincode] = useState("");
  const [isLoadingProfile, setIsLoadingProfile] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<
    Partial<Record<ProfileFieldKey, string>>
  >({});
  const [popupState, setPopupState] = useState<{
    visible: boolean;
    title: string;
    message: string;
    variant: "success" | "error";
    navigateBackOnClose?: boolean;
  }>({
    visible: false,
    title: "",
    message: "",
    variant: "success",
  });

  function clearFieldError(key: ProfileFieldKey) {
    setFieldErrors((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  }

  const applyProfileData = useCallback(
    (data: {
      fullName?: string;
      phone?: string;
      businessName?: string;
      gstNumber?: string;
      addressLine?: string;
      city?: string;
      state?: string;
      pincode?: string;
    }) => {
      if (data.fullName && !isGenericPlaceholderName(data.fullName)) {
        setFullName((prev) => prev || sanitizeNameInput(data.fullName ?? ""));
      }
      if (data.phone) {
        setPhone((prev) => prev || sanitizePhoneInput(data.phone ?? ""));
      }
      if (data.businessName) {
        setBusinessName((prev) => prev || data.businessName || "");
      }
      if (data.gstNumber) {
        setGstNumber((prev) => prev || data.gstNumber || "");
      }
      if (data.addressLine) {
        setAddressLine((prev) => prev || data.addressLine || "");
      }
      if (data.city) {
        setCity((prev) => prev || sanitizeNameInput(data.city ?? ""));
      }
      if (data.state) {
        setStateName((prev) => prev || sanitizeNameInput(data.state ?? ""));
      }
      if (data.pincode) {
        setPincode((prev) => prev || sanitizePincodeInput(data.pincode ?? ""));
      }
    },
    []
  );

  const hydrateExistingProfile = useCallback(async () => {
    if (!isAuthenticated || !currentUser) return;
    setIsLoadingProfile(true);
    try {
      const freshProfile = await refreshUserProfileRef.current().catch(() => null);
      const profile = freshProfile ?? userProfileRef.current;

      const resolvedName =
        profile?.fullName && !isGenericPlaceholderName(profile.fullName)
          ? profile.fullName
          : currentUser.displayName ?? "";

      applyProfileData({
        fullName: resolvedName,
        phone: profile?.phone,
        businessName: profile?.businessName,
        gstNumber: (profile as { gstNumber?: string } | null)?.gstNumber,
        addressLine: profile?.businessAddress || profile?.addressLine,
        city: profile?.city,
        state: profile?.state,
        pincode: profile?.pincode,
      });

      // Fallback: if users/{uid} lacks address/phone/name, pull from latest order/service.
      const needsFallback =
        !resolvedName ||
        !profile?.phone ||
        !profile?.addressLine ||
        !profile?.city ||
        !profile?.pincode;

      if (needsFallback) {
        const [orders, services] = await Promise.all([
          fetchCustomerOrdersFromFirestore(currentUser.uid).catch(() => []),
          fetchCustomerServiceRequests(currentUser.uid).catch(() => []),
        ]);

        const latestOrder = orders[0];
        if (latestOrder?.shippingAddress) {
          applyProfileData({
            fullName: latestOrder.shippingAddress.fullName,
            phone: latestOrder.shippingAddress.phone,
            addressLine: latestOrder.shippingAddress.addressLine,
            city: latestOrder.shippingAddress.city,
            state: latestOrder.shippingAddress.state,
            pincode: latestOrder.shippingAddress.pincode,
          });
        }

        const latestService = services[0];
        if (latestService) {
          applyProfileData({
            fullName: latestService.customerName,
            phone: latestService.phone,
            addressLine: latestService.address,
          });
        }
      }
    } finally {
      setIsLoadingProfile(false);
    }
  }, [
    isAuthenticated,
    currentUser,
    applyProfileData,
  ]);

  useFocusEffect(
    useCallback(() => {
      hydrateExistingProfile();
    }, [hydrateExistingProfile])
  );

  useEffect(() => {
    if (!userProfile && !currentUser) return;
    const rawName = (userProfile?.fullName ?? "").trim();
    const resolvedName = !isGenericPlaceholderName(rawName)
      ? rawName
      : (currentUser?.displayName ?? "").trim();

    applyProfileData({
      fullName: resolvedName,
      phone: userProfile?.phone,
      businessName: userProfile?.businessName,
      gstNumber: (userProfile as { gstNumber?: string } | null)?.gstNumber,
      addressLine: userProfile?.businessAddress || userProfile?.addressLine,
      city: userProfile?.city,
      state: userProfile?.state,
      pincode: userProfile?.pincode,
    });
  }, [userProfile, currentUser, applyProfileData]);

  async function handleSaveProfile() {
    setErrorMessage(null);

    if (!isAuthenticated || !currentUser) {
      router.replace("/(auth)/login");
      return;
    }

    const nextErrors: Partial<Record<ProfileFieldKey, string>> = {};
    const nameError = validatePersonName(fullName, "Full name");
    if (nameError) nextErrors.fullName = nameError;

    const phoneError = validatePhoneNumber(phone);
    if (phoneError) nextErrors.phone = phoneError;

    if (isDealer && businessName.trim().length < 2) {
      nextErrors.businessName = "Business name is required.";
    }

    const cityError = validatePersonName(city, "City", false);
    if (cityError) nextErrors.city = cityError;

    const stateError = validatePersonName(stateName, "State", false);
    if (stateError) nextErrors.state = stateError;

    const pincodeError = validatePincode(pincode, false);
    if (pincodeError) nextErrors.pincode = pincodeError;

    const normalizedPhone = sanitizePhoneInput(phone);
    const normalizedPincode = sanitizePincodeInput(pincode);

    setFieldErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      const msg = "Please check the highlighted profile fields.";
      setErrorMessage(msg);
      scrollViewRef.current?.scrollTo({ y: 0, animated: true });
      setPopupState({
        visible: true,
        title: "Invalid Details",
        message: msg,
        variant: "error",
      });
      return;
    }

    setIsSaving(true);
    try {
      await updateCustomerProfileDetails(currentUser.uid, {
        fullName,
        phone: normalizedPhone,
        addressLine,
        city,
        state: stateName,
        pincode: normalizedPincode,
        ...(isDealer
          ? {
              businessName: businessName.trim(),
              gstNumber: gstNumber.trim().toUpperCase(),
              businessAddress: addressLine.trim(),
            }
          : {}),
      });
      await refreshUserProfile();

      setPopupState({
        visible: true,
        title: "Profile Updated",
        message: isDealer
          ? "Your business profile details have been saved."
          : "Your profile and delivery address have been saved.",
        variant: "success",
        navigateBackOnClose: true,
      });
    } catch (error) {
      const friendlyMsg = getFriendlyFirebaseErrorMessage(error);
      setErrorMessage(friendlyMsg);
      scrollViewRef.current?.scrollTo({ y: 0, animated: true });
      setPopupState({
        visible: true,
        title: "Update Failed",
        message: friendlyMsg,
        variant: "error",
      });
    } finally {
      setIsSaving(false);
    }
  }

  if (!isAuthenticated || !currentUser) {
    return (
      <SafeAreaView style={styles.emptyWrap} edges={["bottom"]}>
        <EmptyState
          iconName="person-outline"
          title="Sign In Required"
          message="Sign in to view and update your profile details and saved delivery address."
          buttonLabel="Sign In"
          onPressButton={() => router.replace("/(auth)/login")}
        />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={["bottom"]}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={styles.flexOne}>
        <ScrollView
          ref={scrollViewRef}
          contentContainerStyle={[
            styles.scrollContent,
            narrowContainerStyle,
            { paddingBottom: Math.max(insets.bottom, 20) + 20 },
          ]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}>
          <AnimatedFadeIn style={styles.card}>
            {isLoadingProfile ? (
              <View style={styles.loadingRow}>
                <ActivityIndicator size="small" color={AQUAPURE_COLORS.primary} />
                <Text style={styles.loadingHint}>
                  Loading your saved account details...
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

            <Text style={styles.label}>Email (Read-only)</Text>
            <TextInput
              value={userProfile?.email ?? currentUser.email ?? ""}
              editable={false}
              style={[styles.input, styles.disabledInput]}
            />

            <Text
              style={[
                styles.label,
                fieldErrors.fullName && styles.labelError,
              ]}>
              Full Name *
            </Text>
            <TextInput
              value={fullName}
              onChangeText={(text) => {
                setFullName(sanitizeNameInput(text));
                clearFieldError("fullName");
              }}
              placeholder="Enter full name (letters only)"
              placeholderTextColor={AQUAPURE_COLORS.textLight}
              style={[styles.input, fieldErrors.fullName && styles.inputError]}
            />
            {fieldErrors.fullName ? (
              <Text style={styles.fieldErrorText}>{fieldErrors.fullName}</Text>
            ) : null}

            <Text
              style={[styles.label, fieldErrors.phone && styles.labelError]}>
              Phone Number *
            </Text>
            <TextInput
              value={phone}
              onChangeText={(text) => {
                setPhone(sanitizePhoneInput(text));
                clearFieldError("phone");
              }}
              keyboardType="phone-pad"
              maxLength={10}
              placeholder="10-digit mobile number"
              placeholderTextColor={AQUAPURE_COLORS.textLight}
              style={[styles.input, fieldErrors.phone && styles.inputError]}
            />
            {fieldErrors.phone ? (
              <Text style={styles.fieldErrorText}>{fieldErrors.phone}</Text>
            ) : null}

            {isDealer ? (
              <>
                <Text
                  style={[
                    styles.label,
                    fieldErrors.businessName && styles.labelError,
                  ]}>
                  Business Name *
                </Text>
                <TextInput
                  value={businessName}
                  onChangeText={(text) => {
                    setBusinessName(text);
                    clearFieldError("businessName");
                  }}
                  placeholder="Dealership / company name"
                  placeholderTextColor={AQUAPURE_COLORS.textLight}
                  style={[
                    styles.input,
                    fieldErrors.businessName && styles.inputError,
                  ]}
                />
                {fieldErrors.businessName ? (
                  <Text style={styles.fieldErrorText}>
                    {fieldErrors.businessName}
                  </Text>
                ) : null}

                <Text style={styles.label}>GST Number (Optional)</Text>
                <TextInput
                  value={gstNumber}
                  onChangeText={(text) => setGstNumber(text.toUpperCase())}
                  autoCapitalize="characters"
                  placeholder="22AAAAA0000A1Z5"
                  placeholderTextColor={AQUAPURE_COLORS.textLight}
                  style={styles.input}
                />
              </>
            ) : null}

            <Text style={styles.sectionDividerTitle}>
              {isDealer ? "Business Address" : "Delivery Address"}
            </Text>

            <AddressSearchPicker
              onSelectAddress={(selectedLocation) => {
                setAddressLine(selectedLocation.addressLine);
                if (selectedLocation.city) {
                  setCity(sanitizeNameInput(selectedLocation.city));
                  clearFieldError("city");
                }
                if (selectedLocation.state) {
                  setStateName(sanitizeNameInput(selectedLocation.state));
                  clearFieldError("state");
                }
                if (selectedLocation.pincode) {
                  setPincode(sanitizePincodeInput(selectedLocation.pincode));
                  clearFieldError("pincode");
                }
              }}
            />

            <Text style={styles.label}>Street / House Address</Text>
            <TextInput
              value={addressLine}
              onChangeText={setAddressLine}
              multiline
              placeholder="House/Flat No., Street, Area, Landmark"
              placeholderTextColor={AQUAPURE_COLORS.textLight}
              style={[styles.input, styles.multilineInput]}
            />

            <View style={styles.twoColRow}>
              <View style={styles.halfCol}>
                <Text
                  style={[styles.label, fieldErrors.city && styles.labelError]}>
                  City
                </Text>
                <TextInput
                  value={city}
                  onChangeText={(text) => {
                    setCity(sanitizeNameInput(text));
                    clearFieldError("city");
                  }}
                  placeholder="City"
                  placeholderTextColor={AQUAPURE_COLORS.textLight}
                  style={[styles.input, fieldErrors.city && styles.inputError]}
                />
                {fieldErrors.city ? (
                  <Text style={styles.fieldErrorText}>{fieldErrors.city}</Text>
                ) : null}
              </View>
              <View style={styles.halfCol}>
                <Text
                  style={[
                    styles.label,
                    fieldErrors.pincode && styles.labelError,
                  ]}>
                  Pincode
                </Text>
                <TextInput
                  value={pincode}
                  onChangeText={(text) => {
                    setPincode(sanitizePincodeInput(text));
                    clearFieldError("pincode");
                  }}
                  keyboardType="number-pad"
                  maxLength={6}
                  placeholder="600001"
                  placeholderTextColor={AQUAPURE_COLORS.textLight}
                  style={[
                    styles.input,
                    fieldErrors.pincode && styles.inputError,
                  ]}
                />
                {fieldErrors.pincode ? (
                  <Text style={styles.fieldErrorText}>
                    {fieldErrors.pincode}
                  </Text>
                ) : null}
              </View>
            </View>

            <Text
              style={[styles.label, fieldErrors.state && styles.labelError]}>
              State
            </Text>
            <TextInput
              value={stateName}
              onChangeText={(text) => {
                setStateName(sanitizeNameInput(text));
                clearFieldError("state");
              }}
              placeholder="State (e.g. Tamil Nadu)"
              placeholderTextColor={AQUAPURE_COLORS.textLight}
              style={[styles.input, fieldErrors.state && styles.inputError]}
            />
            {fieldErrors.state ? (
              <Text style={styles.fieldErrorText}>{fieldErrors.state}</Text>
            ) : null}

            <AnimatedButton
              title="Save Changes"
              variant="primary"
              loading={isSaving}
              onPress={handleSaveProfile}
              style={styles.saveButton}
            />
          </AnimatedFadeIn>
        </ScrollView>
      </KeyboardAvoidingView>

      <AppPopupModal
        visible={popupState.visible}
        title={popupState.title}
        message={popupState.message}
        variant={popupState.variant}
        onClose={() => {
          const shouldGoBack = popupState.navigateBackOnClose;
          setPopupState((prev) => ({ ...prev, visible: false }));
          if (shouldGoBack) {
            router.back();
          }
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flexOne: { flex: 1 },
  safeArea: {
    flex: 1,
    backgroundColor: AQUAPURE_COLORS.background,
  },
  emptyWrap: {
    flex: 1,
    justifyContent: "center",
    padding: AQUAPURE_SPACING.xl,
    backgroundColor: AQUAPURE_COLORS.background,
  },
  scrollContent: {
    padding: AQUAPURE_SPACING.lg,
    paddingBottom: AQUAPURE_SPACING.xxl,
  },
  card: {
    backgroundColor: AQUAPURE_COLORS.secondary,
    borderRadius: AQUAPURE_RADIUS.lg,
    padding: AQUAPURE_SPACING.lg,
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
    fontWeight: "600",
    color: AQUAPURE_COLORS.danger,
  },
  loadingRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: AQUAPURE_SPACING.sm,
    backgroundColor: AQUAPURE_COLORS.primaryLight,
    borderRadius: AQUAPURE_RADIUS.sm,
    paddingHorizontal: AQUAPURE_SPACING.md,
    paddingVertical: 8,
    marginBottom: AQUAPURE_SPACING.sm,
  },
  loadingHint: {
    fontSize: 12,
    fontWeight: "600",
    color: AQUAPURE_COLORS.primaryDark,
  },
  label: {
    fontSize: 12,
    fontWeight: "600",
    color: AQUAPURE_COLORS.textMuted,
    marginTop: AQUAPURE_SPACING.md,
    marginBottom: 4,
  },
  labelError: {
    color: AQUAPURE_COLORS.danger,
  },
  sectionDividerTitle: {
    fontSize: 15,
    fontWeight: "700",
    color: AQUAPURE_COLORS.text,
    marginTop: AQUAPURE_SPACING.lg,
  },
  input: {
    backgroundColor: AQUAPURE_COLORS.background,
    borderWidth: 1,
    borderColor: AQUAPURE_COLORS.border,
    borderRadius: AQUAPURE_RADIUS.md,
    paddingHorizontal: AQUAPURE_SPACING.md,
    paddingVertical: 11,
    fontSize: 14,
    color: AQUAPURE_COLORS.text,
  },
  inputError: {
    borderColor: AQUAPURE_COLORS.danger,
    borderWidth: 1.5,
    backgroundColor: AQUAPURE_COLORS.dangerBackground,
  },
  fieldErrorText: {
    fontSize: 11,
    fontWeight: "600",
    color: AQUAPURE_COLORS.danger,
    marginTop: 4,
  },
  disabledInput: {
    color: AQUAPURE_COLORS.textMuted,
  },
  multilineInput: {
    minHeight: 72,
    textAlignVertical: "top",
  },
  twoColRow: {
    flexDirection: "row",
    gap: AQUAPURE_SPACING.md,
  },
  halfCol: {
    flex: 1,
  },
  saveButton: {
    marginTop: AQUAPURE_SPACING.xl,
    backgroundColor: AQUAPURE_COLORS.primary,
    borderRadius: AQUAPURE_RADIUS.md,
    height: 48,
    alignItems: "center",
    justifyContent: "center",
  },
  btnDisabled: {
    opacity: 0.7,
  },
  saveButtonText: {
    color: AQUAPURE_COLORS.secondary,
    fontSize: 15,
    fontWeight: "700",
  },
});
