/**
 * Customer Checkout Screen (Stage 3: Delivery Details & Order Placement)
 *
 * Collects delivery address, validates inputs and live Firestore stock,
 * creates an order document in the Firestore `orders` collection, and
 * clears the customer's cart upon order placement.
 */

import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React, { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";

import { AddressSearchPicker } from "../components/aquapure/AddressSearchPicker";
import { RazorpayTestModal } from "../components/aquapure/RazorpayTestModal";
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
import { useCart } from "../context/CartContext";
import { updateCustomerSavedAddress } from "../services/authService";
import { getFriendlyFirebaseErrorMessage } from "../services/firebaseErrorHelper";
import {
  calculateOrderDeliveryFee,
  placeCustomerOrderInFirestore,
  type PaymentMethod,
} from "../services/orderService";
import { startRazorpayTestCheckout } from "../services/paymentService";
import {
  sanitizeNameInput,
  sanitizePhoneInput,
  sanitizePincodeInput,
  validatePersonName,
  validatePhoneNumber,
  validatePincode,
} from "../services/validationHelper";

type CheckoutFieldKey =
  | "fullName"
  | "phone"
  | "address"
  | "pincode"
  | "city"
  | "state";

export default function CheckoutScreen() {
  const router = useRouter();
  const scrollViewRef = useRef<React.ComponentRef<typeof ScrollView> | null>(null);
  const insets = useSafeAreaInsets();
  const { narrowContainerStyle } = useResponsiveLayout();
  const { currentUser, userProfile, isAuthenticated, refreshUserProfile } =
    useAuth();
  const { cartItems, cartSubtotal, clearCart, validateCartStock } = useCart();

  const [customerFullName, setCustomerFullName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [deliveryAddress, setDeliveryAddress] = useState("");
  const [deliveryPincode, setDeliveryPincode] = useState("");
  const [deliveryCity, setDeliveryCity] = useState("");
  const [deliveryState, setDeliveryState] = useState("");
  const [selectedPaymentMethod, setSelectedPaymentMethod] =
    useState<PaymentMethod>("cod");
  const [shouldSaveAddress, setShouldSaveAddress] = useState(true);
  const [isPlacingOrder, setIsPlacingOrder] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<
    Partial<Record<CheckoutFieldKey, string>>
  >({});
  const [inAppRazorpaySession, setInAppRazorpaySession] = useState<{
    orderId: string;
    orderNumber: string;
    totalAmount: number;
    customerName: string;
    customerPhone: string;
    razorpayOrderId: string;
  } | null>(null);
  const [popupState, setPopupState] = useState<{
    visible: boolean;
    title: string;
    message: string;
    variant: "success" | "error" | "info";
    orderIdToTrack?: string;
    confirmLabel?: string;
  }>({
    visible: false,
    title: "",
    message: "",
    variant: "success",
  });

  function clearFieldError(field: CheckoutFieldKey) {
    setFieldErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  }

  // Pre-fill delivery details from the customer's saved Firestore profile.
  useEffect(() => {
    if (!userProfile) return;
    setCustomerFullName((prev) => prev || userProfile.fullName || "");
    setCustomerPhone((prev) => prev || userProfile.phone || "");
    setDeliveryAddress((prev) => prev || userProfile.addressLine || "");
    setDeliveryPincode((prev) => prev || userProfile.pincode || "");
    setDeliveryCity((prev) => prev || userProfile.city || "");
    setDeliveryState((prev) => prev || userProfile.state || "");
  }, [userProfile]);

  const deliveryFee = calculateOrderDeliveryFee(cartSubtotal);
  const orderTotalAmount = cartSubtotal + deliveryFee;

  async function handlePlaceOrder() {
    setErrorMessage(null);

    if (!isAuthenticated || !currentUser) {
      Alert.alert(
        "Sign In Required",
        "Please sign in or create a customer account to place your order.",
        [
          { text: "Cancel", style: "cancel" },
          { text: "Sign In", onPress: () => router.push("/(auth)/login") },
        ]
      );
      return;
    }

    const stockCheck = validateCartStock();
    if (!stockCheck.isValid) {
      setErrorMessage(stockCheck.message ?? "Please review cart stock.");
      return;
    }

    const nextFieldErrors: Partial<Record<CheckoutFieldKey, string>> = {};

    const nameErr = validatePersonName(customerFullName, "Full name");
    if (nameErr) nextFieldErrors.fullName = nameErr;

    const phoneErr = validatePhoneNumber(customerPhone);
    if (phoneErr) nextFieldErrors.phone = phoneErr;

    if (deliveryAddress.trim().length < 6) {
      nextFieldErrors.address = "Complete delivery address is required.";
    }

    const pincodeErr = validatePincode(deliveryPincode, true);
    if (pincodeErr) nextFieldErrors.pincode = pincodeErr;

    const cityErr = validatePersonName(deliveryCity, "City");
    if (cityErr) nextFieldErrors.city = cityErr;

    const stateErr = validatePersonName(deliveryState, "State");
    if (stateErr) nextFieldErrors.state = stateErr;

    const normalizedPhone = sanitizePhoneInput(customerPhone);
    const normalizedPincode = sanitizePincodeInput(deliveryPincode);

    setFieldErrors(nextFieldErrors);

    if (Object.keys(nextFieldErrors).length > 0) {
      const msg = "Please complete the highlighted required delivery fields.";
      setErrorMessage(msg);
      scrollViewRef.current?.scrollTo({ y: 0, animated: true });
      setPopupState({
        visible: true,
        title: "Missing Required Details",
        message: msg,
        variant: "error",
      });
      return;
    }

    setIsPlacingOrder(true);
    try {
      const createdOrder = await placeCustomerOrderInFirestore({
        userId: currentUser.uid,
        customerEmail: currentUser.email ?? userProfile?.email ?? "",
        cartItems: cartItems.map((item) => ({
          productId: item.product.id,
          quantity: item.quantity,
        })),
        shippingAddress: {
          fullName: customerFullName.trim(),
          phone: normalizedPhone,
          addressLine: deliveryAddress.trim(),
          pincode: normalizedPincode,
          city: deliveryCity.trim(),
          state: deliveryState.trim(),
        },
        paymentMethod: selectedPaymentMethod,
      });

      if (shouldSaveAddress) {
        try {
          await updateCustomerSavedAddress(currentUser.uid, {
            phone: normalizedPhone,
            addressLine: deliveryAddress.trim(),
            city: deliveryCity.trim(),
            state: deliveryState.trim(),
            pincode: normalizedPincode,
          });
          await refreshUserProfile();
        } catch (profileSaveError) {
          console.warn(
            "[AquaPure Checkout] Address profile save skipped:",
            profileSaveError
          );
        }
      }

      clearCart();

      if (selectedPaymentMethod === "razorpay_pending") {
        try {
          const razorpaySession = await startRazorpayTestCheckout({
            aquapureOrderId: createdOrder.id,
            orderNumber: createdOrder.orderNumber,
            amountInInr: createdOrder.totalAmount,
            customerName: customerFullName.trim(),
            customerEmail: currentUser.email ?? userProfile?.email ?? "",
            customerPhone: normalizedPhone,
          });

          if (razorpaySession.mode === "backend" && razorpaySession.checkoutUrl) {
            await Linking.openURL(razorpaySession.checkoutUrl);
            router.replace({
              pathname: "/order/[id]",
              params: { id: createdOrder.id },
            });
            return;
          }

          setInAppRazorpaySession({
            orderId: createdOrder.id,
            orderNumber: createdOrder.orderNumber,
            totalAmount: createdOrder.totalAmount,
            customerName: customerFullName.trim(),
            customerPhone: normalizedPhone,
            razorpayOrderId: razorpaySession.razorpayOrderId,
          });
          return;
        } catch (paymentError) {
          const paymentMessage =
            paymentError instanceof Error
              ? paymentError.message
              : "Could not launch Razorpay Checkout.";
          setPopupState({
            visible: true,
            title: "Order Saved — Payment Pending",
            message: `Order ${createdOrder.orderNumber} was saved, but Razorpay Checkout could not open: ${paymentMessage}\n\nYou can complete or verify payment from Order Details.`,
            variant: "info",
            orderIdToTrack: createdOrder.id,
            confirmLabel: "Open Order Details",
          });
          return;
        }
      }

      setPopupState({
        visible: true,
        title: "Order Placed!",
        message: `Order ${createdOrder.orderNumber} has been created (${createdOrder.status}).`,
        variant: "success",
        orderIdToTrack: createdOrder.id,
        confirmLabel: "Track Order",
      });
    } catch (error) {
      const friendlyErr = getFriendlyFirebaseErrorMessage(error);
      setErrorMessage(friendlyErr);
      scrollViewRef.current?.scrollTo({ y: 0, animated: true });
      setPopupState({
        visible: true,
        title: "Order Failed",
        message: friendlyErr,
        variant: "error",
      });
    } finally {
      setIsPlacingOrder(false);
    }
  }

  const confirmationPopup = (
    <AppPopupModal
      visible={popupState.visible}
      title={popupState.title}
      message={popupState.message}
      variant={popupState.variant}
      confirmLabel={popupState.confirmLabel ?? "OK"}
      onClose={() => {
        const targetId = popupState.orderIdToTrack;
        setPopupState((prev) => ({ ...prev, visible: false }));
        if (targetId) {
          router.replace({
            pathname: "/order/[id]",
            params: { id: targetId },
          });
        }
      }}
    />
  );

  if (cartItems.length === 0 && !inAppRazorpaySession) {
    return (
      <SafeAreaView style={styles.emptySafeArea} edges={["bottom"]}>
        <EmptyState
          iconName="cart-outline"
          title="No Items for Checkout"
          message="Add water purifiers, filters, or spares to your cart first."
          buttonLabel="Browse Catalog"
          onPressButton={() => router.replace("/(tabs)/categories")}
        />
        {confirmationPopup}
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
          contentContainerStyle={[styles.scrollContent, narrowContainerStyle]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}>
          <AnimatedFadeIn>
          {!isAuthenticated ? (
            <View style={styles.authNoticeCard}>
              <Ionicons
                name="person-circle-outline"
                size={24}
                color={AQUAPURE_COLORS.primary}
              />
              <View style={styles.authNoticeTextCol}>
                <Text style={styles.authNoticeTitle}>Sign In to Place Order</Text>
                <Text style={styles.authNoticeSubtitle}>
                  Your cart stays saved while you sign in or register.
                </Text>
              </View>
              <Pressable
                onPress={() => router.push("/(auth)/login")}
                style={styles.authNoticeBtn}>
                <Text style={styles.authNoticeBtnText}>Sign In</Text>
              </Pressable>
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

          {/* Delivery Address Form */}
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Delivery Details</Text>

            <AddressSearchPicker
              onSelectAddress={(selectedLocation) => {
                setDeliveryAddress(selectedLocation.addressLine);
                clearFieldError("address");
                if (selectedLocation.city) {
                  setDeliveryCity(sanitizeNameInput(selectedLocation.city));
                  clearFieldError("city");
                }
                if (selectedLocation.state) {
                  setDeliveryState(sanitizeNameInput(selectedLocation.state));
                  clearFieldError("state");
                }
                if (selectedLocation.pincode) {
                  setDeliveryPincode(sanitizePincodeInput(selectedLocation.pincode));
                  clearFieldError("pincode");
                }
              }}
            />

            <Text
              style={[
                styles.fieldLabel,
                fieldErrors.fullName && styles.fieldLabelError,
              ]}>
              Full Name *
            </Text>
            <TextInput
              value={customerFullName}
              onChangeText={(text) => {
                setCustomerFullName(sanitizeNameInput(text));
                clearFieldError("fullName");
              }}
              placeholder="Recipient full name (letters only)"
              placeholderTextColor={AQUAPURE_COLORS.textLight}
              style={[styles.input, fieldErrors.fullName && styles.inputError]}
            />
            {fieldErrors.fullName ? (
              <Text style={styles.fieldErrorText}>{fieldErrors.fullName}</Text>
            ) : null}

            <Text
              style={[
                styles.fieldLabel,
                fieldErrors.phone && styles.fieldLabelError,
              ]}>
              Phone Number *
            </Text>
            <TextInput
              value={customerPhone}
              onChangeText={(text) => {
                setCustomerPhone(sanitizePhoneInput(text));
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

            <Text
              style={[
                styles.fieldLabel,
                fieldErrors.address && styles.fieldLabelError,
              ]}>
              Delivery Address *
            </Text>
            <TextInput
              value={deliveryAddress}
              onChangeText={(text) => {
                setDeliveryAddress(text);
                clearFieldError("address");
              }}
              multiline
              placeholder="House/Flat No., Street, Area, Landmark"
              placeholderTextColor={AQUAPURE_COLORS.textLight}
              style={[
                styles.input,
                styles.multilineInput,
                fieldErrors.address && styles.inputError,
              ]}
            />
            {fieldErrors.address ? (
              <Text style={styles.fieldErrorText}>{fieldErrors.address}</Text>
            ) : null}

            <View style={styles.twoColRow}>
              <View style={styles.halfCol}>
                <Text
                  style={[
                    styles.fieldLabel,
                    fieldErrors.pincode && styles.fieldLabelError,
                  ]}>
                  Pincode *
                </Text>
                <TextInput
                  value={deliveryPincode}
                  onChangeText={(text) => {
                    setDeliveryPincode(sanitizePincodeInput(text));
                    clearFieldError("pincode");
                  }}
                  keyboardType="number-pad"
                  maxLength={6}
                  placeholder="600001"
                  placeholderTextColor={AQUAPURE_COLORS.textLight}
                  style={[styles.input, fieldErrors.pincode && styles.inputError]}
                />
                {fieldErrors.pincode ? (
                  <Text style={styles.fieldErrorText}>
                    {fieldErrors.pincode}
                  </Text>
                ) : null}
              </View>

              <View style={styles.halfCol}>
                <Text
                  style={[
                    styles.fieldLabel,
                    fieldErrors.city && styles.fieldLabelError,
                  ]}>
                  City *
                </Text>
                <TextInput
                  value={deliveryCity}
                  onChangeText={(text) => {
                    setDeliveryCity(sanitizeNameInput(text));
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
            </View>

            <Text
              style={[
                styles.fieldLabel,
                fieldErrors.state && styles.fieldLabelError,
              ]}>
              State *
            </Text>
            <TextInput
              value={deliveryState}
              onChangeText={(text) => {
                setDeliveryState(sanitizeNameInput(text));
                clearFieldError("state");
              }}
              placeholder="State (e.g. Tamil Nadu)"
              placeholderTextColor={AQUAPURE_COLORS.textLight}
              style={[styles.input, fieldErrors.state && styles.inputError]}
            />
            {fieldErrors.state ? (
              <Text style={styles.fieldErrorText}>{fieldErrors.state}</Text>
            ) : null}

            {isAuthenticated ? (
              <Pressable
                onPress={() => setShouldSaveAddress((prev) => !prev)}
                style={styles.checkboxRow}>
                <Ionicons
                  name={shouldSaveAddress ? "checkbox" : "square-outline"}
                  size={20}
                  color={AQUAPURE_COLORS.primary}
                />
                <Text style={styles.checkboxLabel}>
                  Save this delivery address to my profile
                </Text>
              </Pressable>
            ) : null}
          </View>

          {/* Payment Method Selection */}
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Payment Method</Text>

            <Pressable
              onPress={() => setSelectedPaymentMethod("cod")}
              style={[
                styles.paymentOption,
                selectedPaymentMethod === "cod" && styles.paymentOptionActive,
              ]}>
              <Ionicons
                name={
                  selectedPaymentMethod === "cod"
                    ? "radio-button-on"
                    : "radio-button-off"
                }
                size={20}
                color={AQUAPURE_COLORS.primary}
              />
              <View style={styles.paymentTextCol}>
                <Text style={styles.paymentTitle}>Cash on Delivery (COD)</Text>
                <Text style={styles.paymentSubtitle}>
                  Pay by cash or UPI when your AquaPure product arrives.
                </Text>
              </View>
            </Pressable>

            <Pressable
              onPress={() => setSelectedPaymentMethod("razorpay_pending")}
              style={[
                styles.paymentOption,
                selectedPaymentMethod === "razorpay_pending" &&
                  styles.paymentOptionActive,
              ]}>
              <Ionicons
                name={
                  selectedPaymentMethod === "razorpay_pending"
                    ? "radio-button-on"
                    : "radio-button-off"
                }
                size={20}
                color={AQUAPURE_COLORS.primary}
              />
              <View style={styles.paymentTextCol}>
                <Text style={styles.paymentTitle}>
                  Razorpay Online Payment
                </Text>
                <Text style={styles.paymentSubtitle}>
                  Pay securely via UPI, Cards, or Netbanking.
                </Text>
              </View>
            </Pressable>
          </View>

          {/* Order Summary Card */}
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Order Summary</Text>

            {cartItems.map((item) => (
              <View key={item.product.id} style={styles.summaryItemRow}>
                <Text numberOfLines={1} style={styles.summaryItemName}>
                  {item.quantity} × {item.product.name}
                </Text>
                <Text style={styles.summaryItemPrice}>
                  ₹{(item.product.price * item.quantity).toLocaleString("en-IN")}
                </Text>
              </View>
            ))}

            <View style={styles.divider} />

            <View style={styles.summaryLine}>
              <Text style={styles.summaryLabel}>Subtotal</Text>
              <Text style={styles.summaryValue}>
                ₹{cartSubtotal.toLocaleString("en-IN")}
              </Text>
            </View>
            <View style={styles.summaryLine}>
              <Text style={styles.summaryLabel}>Delivery Fee</Text>
              <Text style={styles.summaryValue}>
                {deliveryFee === 0 ? "FREE" : `₹${deliveryFee}`}
              </Text>
            </View>
            <View style={[styles.summaryLine, styles.totalLine]}>
              <Text style={styles.totalLabel}>Total Payable</Text>
              <Text style={styles.totalValue}>
                ₹{orderTotalAmount.toLocaleString("en-IN")}
              </Text>
            </View>
          </View>
          </AnimatedFadeIn>
        </ScrollView>

        <View
          style={[
            styles.footerBar,
            { paddingBottom: Math.max(insets.bottom, 12) + 4 },
          ]}>
          <AnimatedButton
            title={
              selectedPaymentMethod === "razorpay_pending"
                ? `Pay with Razorpay • ₹${orderTotalAmount.toLocaleString("en-IN")}`
                : `Place Order • ₹${orderTotalAmount.toLocaleString("en-IN")}`
            }
            variant="primary"
            loading={isPlacingOrder}
            onPress={handlePlaceOrder}
            style={narrowContainerStyle}
          />
        </View>
      </KeyboardAvoidingView>

      {confirmationPopup}

      <RazorpayTestModal
        visible={Boolean(inAppRazorpaySession)}
        orderNumber={inAppRazorpaySession?.orderNumber ?? ""}
        amountInInr={inAppRazorpaySession?.totalAmount ?? 0}
        razorpayOrderId={inAppRazorpaySession?.razorpayOrderId ?? ""}
        customerName={inAppRazorpaySession?.customerName ?? ""}
        customerPhone={inAppRazorpaySession?.customerPhone ?? ""}
        onSuccess={(razorpayPaymentId) => {
          const targetId = inAppRazorpaySession?.orderId;
          const orderNum = inAppRazorpaySession?.orderNumber ?? "";
          setInAppRazorpaySession(null);
          setPopupState({
            visible: true,
            title: "Payment Successful",
            message: `Razorpay payment ${razorpayPaymentId} completed for order ${orderNum}.`,
            variant: "success",
            orderIdToTrack: targetId,
            confirmLabel: "Track Order",
          });
        }}
        onDismiss={() => {
          const targetId = inAppRazorpaySession?.orderId;
          setInAppRazorpaySession(null);
          if (targetId) {
            router.replace({
              pathname: "/order/[id]",
              params: { id: targetId },
            });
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
  emptySafeArea: {
    flex: 1,
    backgroundColor: AQUAPURE_COLORS.background,
    justifyContent: "center",
    padding: AQUAPURE_SPACING.xl,
  },
  scrollContent: {
    padding: AQUAPURE_SPACING.lg,
    paddingBottom: AQUAPURE_SPACING.xxl,
  },
  authNoticeCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: AQUAPURE_SPACING.md,
    backgroundColor: AQUAPURE_COLORS.primaryLight,
    borderRadius: AQUAPURE_RADIUS.lg,
    padding: AQUAPURE_SPACING.md,
    marginBottom: AQUAPURE_SPACING.md,
    borderWidth: 1,
    borderColor: AQUAPURE_COLORS.primary,
  },
  authNoticeTextCol: {
    flex: 1,
  },
  authNoticeTitle: {
    fontSize: 13,
    fontWeight: "700",
    color: AQUAPURE_COLORS.primaryDark,
  },
  authNoticeSubtitle: {
    fontSize: 11,
    color: AQUAPURE_COLORS.textMuted,
    marginTop: 2,
  },
  authNoticeBtn: {
    backgroundColor: AQUAPURE_COLORS.primary,
    borderRadius: AQUAPURE_RADIUS.sm,
    paddingHorizontal: AQUAPURE_SPACING.md,
    paddingVertical: 8,
  },
  authNoticeBtnText: {
    color: AQUAPURE_COLORS.secondary,
    fontSize: 12,
    fontWeight: "700",
  },
  errorBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: AQUAPURE_SPACING.sm,
    backgroundColor: AQUAPURE_COLORS.dangerBackground,
    borderRadius: AQUAPURE_RADIUS.md,
    padding: AQUAPURE_SPACING.md,
    marginBottom: AQUAPURE_SPACING.md,
  },
  errorText: {
    flex: 1,
    fontSize: 12,
    fontWeight: "600",
    color: AQUAPURE_COLORS.danger,
  },
  card: {
    backgroundColor: AQUAPURE_COLORS.secondary,
    borderRadius: AQUAPURE_RADIUS.lg,
    padding: AQUAPURE_SPACING.lg,
    marginBottom: AQUAPURE_SPACING.md,
    borderWidth: 1,
    borderColor: AQUAPURE_COLORS.border,
    ...AQUAPURE_SHADOW,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: AQUAPURE_COLORS.text,
    marginBottom: AQUAPURE_SPACING.sm,
  },
  fieldLabel: {
    fontSize: 12,
    fontWeight: "600",
    color: AQUAPURE_COLORS.textMuted,
    marginTop: AQUAPURE_SPACING.sm,
    marginBottom: 4,
  },
  fieldLabelError: {
    color: AQUAPURE_COLORS.danger,
  },
  input: {
    backgroundColor: AQUAPURE_COLORS.background,
    borderWidth: 1,
    borderColor: AQUAPURE_COLORS.border,
    borderRadius: AQUAPURE_RADIUS.md,
    paddingHorizontal: AQUAPURE_SPACING.md,
    paddingVertical: 10,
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
  checkboxRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: AQUAPURE_SPACING.sm,
    marginTop: AQUAPURE_SPACING.md,
  },
  checkboxLabel: {
    fontSize: 13,
    color: AQUAPURE_COLORS.text,
  },
  paymentOption: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: AQUAPURE_SPACING.md,
    borderWidth: 1,
    borderColor: AQUAPURE_COLORS.border,
    borderRadius: AQUAPURE_RADIUS.md,
    padding: AQUAPURE_SPACING.md,
    marginTop: AQUAPURE_SPACING.sm,
  },
  paymentOptionActive: {
    borderColor: AQUAPURE_COLORS.primary,
    backgroundColor: AQUAPURE_COLORS.primaryLight,
  },
  paymentTextCol: {
    flex: 1,
  },
  paymentTitle: {
    fontSize: 14,
    fontWeight: "700",
    color: AQUAPURE_COLORS.text,
  },
  paymentSubtitle: {
    fontSize: 12,
    color: AQUAPURE_COLORS.textMuted,
    marginTop: 2,
    lineHeight: 17,
  },
  summaryItemRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 6,
    gap: AQUAPURE_SPACING.md,
  },
  summaryItemName: {
    flex: 1,
    fontSize: 13,
    color: AQUAPURE_COLORS.text,
  },
  summaryItemPrice: {
    fontSize: 13,
    fontWeight: "600",
    color: AQUAPURE_COLORS.text,
  },
  divider: {
    height: 1,
    backgroundColor: AQUAPURE_COLORS.border,
    marginVertical: AQUAPURE_SPACING.sm,
  },
  summaryLine: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 6,
  },
  summaryLabel: {
    fontSize: 13,
    color: AQUAPURE_COLORS.textMuted,
  },
  summaryValue: {
    fontSize: 13,
    fontWeight: "600",
    color: AQUAPURE_COLORS.text,
  },
  totalLine: {
    marginTop: 6,
    paddingTop: AQUAPURE_SPACING.sm,
    borderTopWidth: 1,
    borderTopColor: AQUAPURE_COLORS.border,
    marginBottom: 0,
  },
  totalLabel: {
    fontSize: 15,
    fontWeight: "700",
    color: AQUAPURE_COLORS.text,
  },
  totalValue: {
    fontSize: 17,
    fontWeight: "800",
    color: AQUAPURE_COLORS.primary,
  },
  footerBar: {
    backgroundColor: AQUAPURE_COLORS.secondary,
    borderTopWidth: 1,
    borderTopColor: AQUAPURE_COLORS.border,
    padding: AQUAPURE_SPACING.lg,
  },
  placeOrderBtn: {
    backgroundColor: AQUAPURE_COLORS.primary,
    borderRadius: AQUAPURE_RADIUS.md,
    height: 50,
    alignItems: "center",
    justifyContent: "center",
  },
  btnDisabled: {
    opacity: 0.7,
  },
  placeOrderText: {
    color: AQUAPURE_COLORS.secondary,
    fontSize: 15,
    fontWeight: "700",
  },
});
