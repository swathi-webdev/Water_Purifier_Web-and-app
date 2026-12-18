/**
 * Customer Order Details & Order Tracking Screen (Stage 3)
 *
 * Displays complete order tracking steps (Pending -> Confirmed -> Processing ->
 * Shipped -> Delivered), delivery address, payment status, ordered products,
 * and allows cancelling a Pending order.
 */

import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import { doc, onSnapshot } from "firebase/firestore";
import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Linking,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";

import { ProductImage } from "../../components/aquapure/ProductImage";
import { RazorpayTestModal } from "../../components/aquapure/RazorpayTestModal";
import {
  AnimatedButton,
  AnimatedFadeIn,
  AppPopupModal,
  useResponsiveLayout,
} from "../../components/aquapure/ResponsiveShell";
import { EmptyState } from "../../components/aquapure/SectionAndEmpty";
import {
  AQUAPURE_COLORS,
  AQUAPURE_RADIUS,
  AQUAPURE_SHADOW,
  AQUAPURE_SPACING,
} from "../../constants/aquapureTheme";
import { resolveProductImage } from "../../constants/productImages";
import { useAuth } from "../../context/AuthContext";
import type { ProductCategoryName } from "../../data/catalogData";
import { db, isFirebaseConfigured } from "../../services/firebaseConfig";
import { getFriendlyFirebaseErrorMessage } from "../../services/firebaseErrorHelper";
import {
  cancelPendingCustomerOrder,
  fetchCustomerOrderByIdFromFirestore,
  type CustomerOrder,
  type OrderStatus,
} from "../../services/orderService";
import {
  fetchRazorpayPaymentStatus,
  startRazorpayTestCheckout,
} from "../../services/paymentService";

const TRACKING_STEPS: Exclude<OrderStatus, "Cancelled">[] = [
  "Pending",
  "Confirmed",
  "Processing",
  "Shipped",
  "Delivered",
];

export default function OrderDetailsScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { currentUser } = useAuth();
  const insets = useSafeAreaInsets();
  const { narrowContainerStyle } = useResponsiveLayout();

  const [order, setOrder] = useState<CustomerOrder | null>(null);
  const [isLoadingOrder, setIsLoadingOrder] = useState(true);
  const [isCancelling, setIsCancelling] = useState(false);
  const [isStartingPayment, setIsStartingPayment] = useState(false);
  const [isCheckingPayment, setIsCheckingPayment] = useState(false);
  const [inAppRazorpayOrderId, setInAppRazorpayOrderId] = useState<string | null>(
    null
  );
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [popupState, setPopupState] = useState<{
    visible: boolean;
    title: string;
    message: string;
    variant: "success" | "error" | "info";
    confirmLabel?: string;
    cancelLabel?: string;
    onConfirm?: () => void;
  }>({
    visible: false,
    title: "",
    message: "",
    variant: "info",
  });

  const loadOrderDetails = useCallback(async () => {
    if (!id) {
      setIsLoadingOrder(false);
      return;
    }

    setIsLoadingOrder(true);
    setErrorMessage(null);
    try {
      const fetchedOrder = await fetchCustomerOrderByIdFromFirestore(id);
      setOrder(fetchedOrder);
    } catch (error) {
      setErrorMessage(getFriendlyFirebaseErrorMessage(error));
    } finally {
      setIsLoadingOrder(false);
    }
  }, [id]);

  useEffect(() => {
    loadOrderDetails();

    if (!isFirebaseConfigured || !id) return;
    const unsubscribe = onSnapshot(
      doc(db, "orders", id),
      () => {
        loadOrderDetails();
      },
      () => undefined
    );

    return () => unsubscribe();
  }, [id, loadOrderDetails]);

  async function handleStartRazorpayPayment() {
    if (!order) return;

    setIsStartingPayment(true);
    try {
      const razorpaySession = await startRazorpayTestCheckout({
        aquapureOrderId: order.id,
        orderNumber: order.orderNumber,
        amountInInr: order.totalAmount,
        customerName: order.shippingAddress.fullName || "AquaPure Customer",
        customerEmail: order.customerEmail || "",
        customerPhone: order.shippingAddress.phone || "",
      });

      if (razorpaySession.mode === "backend" && razorpaySession.checkoutUrl) {
        await Linking.openURL(razorpaySession.checkoutUrl);
        return;
      }

      setInAppRazorpayOrderId(razorpaySession.razorpayOrderId);
    } catch (error) {
      setPopupState({
        visible: true,
        title: "Razorpay Checkout Unavailable",
        message:
          error instanceof Error
            ? error.message
            : "Unable to open Razorpay Checkout.",
        variant: "error",
      });
    } finally {
      setIsStartingPayment(false);
    }
  }

  async function handleCheckPaymentStatus() {
    if (!order) return;

    setIsCheckingPayment(true);
    try {
      const statusResult = await fetchRazorpayPaymentStatus(order.id);
      await loadOrderDetails();

      if (statusResult.verified) {
        setPopupState({
          visible: true,
          title: "Payment Verified",
          message: `Razorpay payment (${statusResult.razorpayPaymentId || "verified"}) has been confirmed on the server.`,
          variant: "success",
        });
      } else {
        setPopupState({
          visible: true,
          title: "Payment Status",
          message: `Current server payment status: ${statusResult.paymentStatus}.`,
          variant: "info",
        });
      }
    } catch (error) {
      setPopupState({
        visible: true,
        title: "Could Not Check Payment",
        message:
          error instanceof Error
            ? error.message
            : "Unable to reach payment verification backend.",
        variant: "error",
      });
    } finally {
      setIsCheckingPayment(false);
    }
  }

  function handleCancelOrder() {
    if (!order || !currentUser) return;

    setPopupState({
      visible: true,
      title: "Cancel Order",
      message: `Are you sure you want to cancel order ${order.orderNumber}?`,
      variant: "info",
      confirmLabel: "Cancel Order",
      cancelLabel: "Keep Order",
      onConfirm: async () => {
        setPopupState((prev) => ({ ...prev, visible: false }));
        setIsCancelling(true);
        try {
          await cancelPendingCustomerOrder(order.id, currentUser.uid);
          await loadOrderDetails();
          setPopupState({
            visible: true,
            title: "Order Cancelled",
            message: `Order ${order.orderNumber} has been cancelled.`,
            variant: "success",
          });
        } catch (error) {
          setPopupState({
            visible: true,
            title: "Could Not Cancel",
            message: getFriendlyFirebaseErrorMessage(error),
            variant: "error",
          });
        } finally {
          setIsCancelling(false);
        }
      },
    });
  }

  if (isLoadingOrder) {
    return (
      <View style={styles.centerState}>
        <ActivityIndicator size="large" color={AQUAPURE_COLORS.primary} />
        <Text style={styles.loadingText}>Loading order details...</Text>
      </View>
    );
  }

  if (errorMessage) {
    return (
      <View style={styles.centerState}>
        <EmptyState
          iconName="cloud-offline-outline"
          title="Unable to Load Order"
          message={errorMessage}
          buttonLabel="Retry"
          onPressButton={loadOrderDetails}
        />
      </View>
    );
  }

  if (!order) {
    return (
      <View style={styles.centerState}>
        <EmptyState
          iconName="receipt-outline"
          title="Order Not Found"
          message="This order could not be found in your account."
          buttonLabel="Back to Orders"
          onPressButton={() => router.replace("/(tabs)/orders")}
        />
      </View>
    );
  }

  const currentStepIndex = TRACKING_STEPS.indexOf(
    order.status === "Cancelled" ? "Pending" : order.status
  );

  return (
    <SafeAreaView style={styles.safeArea} edges={["bottom"]}>
      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          narrowContainerStyle,
          { paddingBottom: Math.max(insets.bottom, 24) + 20 },
        ]}
        refreshControl={
          <RefreshControl
            refreshing={isLoadingOrder}
            onRefresh={loadOrderDetails}
            tintColor={AQUAPURE_COLORS.primary}
          />
        }
        showsVerticalScrollIndicator={false}>
        <AnimatedFadeIn>
        {/* Header Card */}
        <View style={styles.card}>
          <View style={styles.headerTopRow}>
            <View style={styles.headerMetaCol}>
              <Text style={styles.orderNumber}>{order.orderNumber}</Text>
              <Text style={styles.orderDate}>
                Placed on {order.createdAtLabel}
              </Text>
            </View>
            <View
              style={[
                styles.statusBadge,
                order.status === "Cancelled"
                  ? styles.cancelledBadge
                  : styles.activeBadge,
              ]}>
              <Text
                style={[
                  styles.statusBadgeText,
                  order.status === "Cancelled"
                    ? styles.cancelledBadgeText
                    : styles.activeBadgeText,
                ]}>
                {order.status}
              </Text>
            </View>
          </View>

          <View style={styles.paymentRow}>
            <Text style={styles.paymentLabel}>
              Payment:{" "}
              {order.paymentMethod === "cod"
                ? "Cash on Delivery (COD)"
                : "Razorpay"}
            </Text>
            <Text style={styles.paymentStatusText}>{order.paymentStatus}</Text>
          </View>

          {order.razorpayPaymentId ? (
            <Text style={styles.razorpayIdText}>
              Razorpay Payment ID: {order.razorpayPaymentId}
            </Text>
          ) : null}

          {order.paymentMethod === "razorpay_pending" &&
          order.paymentStatus !== "Paid" &&
          order.status !== "Cancelled" ? (
            <View style={styles.paymentActionRow}>
              <View style={styles.payNowCol}>
                <AnimatedButton
                  title={
                    isStartingPayment
                      ? "Opening Razorpay..."
                      : "Pay with Razorpay"
                  }
                  variant="primary"
                  loading={isStartingPayment}
                  onPress={handleStartRazorpayPayment}
                />
              </View>

              <View style={styles.verifyStatusCol}>
                <AnimatedButton
                  title={isCheckingPayment ? "Checking..." : "Refresh Status"}
                  variant="secondary"
                  loading={isCheckingPayment}
                  onPress={handleCheckPaymentStatus}
                />
              </View>
            </View>
          ) : null}
        </View>

        {/* Order Tracking Timeline */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Order Tracking</Text>

          {order.status === "Cancelled" ? (
            <View style={styles.cancelledBanner}>
              <Ionicons
                name="close-circle-outline"
                size={20}
                color={AQUAPURE_COLORS.danger}
              />
              <Text style={styles.cancelledBannerText}>
                This order has been cancelled.
              </Text>
            </View>
          ) : (
            TRACKING_STEPS.map((stepStatus, index) => {
              const isCompleted = index <= currentStepIndex;
              const isCurrent = index === currentStepIndex;
              const isLast = index === TRACKING_STEPS.length - 1;

              return (
                <View key={stepStatus} style={styles.stepRow}>
                  <View style={styles.stepIndicatorCol}>
                    <View
                      style={[
                        styles.stepDot,
                        isCompleted && styles.stepDotCompleted,
                        isCurrent && styles.stepDotCurrent,
                      ]}>
                      {isCompleted ? (
                        <Ionicons
                          name="checkmark"
                          size={12}
                          color={AQUAPURE_COLORS.secondary}
                        />
                      ) : null}
                    </View>
                    {!isLast ? (
                      <View
                        style={[
                          styles.stepConnector,
                          index < currentStepIndex &&
                            styles.stepConnectorCompleted,
                        ]}
                      />
                    ) : null}
                  </View>

                  <View style={styles.stepTextCol}>
                    <Text
                      style={[
                        styles.stepTitle,
                        isCompleted && styles.stepTitleCompleted,
                      ]}>
                      {stepStatus}
                    </Text>
                  </View>
                </View>
              );
            })
          )}
        </View>

        {/* Delivery Address */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Delivery Address</Text>
          <Text style={styles.addressName}>
            {order.shippingAddress.fullName}
          </Text>
          <Text style={styles.addressLine}>
            {order.shippingAddress.addressLine}
          </Text>
          <Text style={styles.addressLine}>
            {order.shippingAddress.city}, {order.shippingAddress.state} -{" "}
            {order.shippingAddress.pincode}
          </Text>
          <Text style={styles.addressPhone}>
            Phone: {order.shippingAddress.phone}
          </Text>
        </View>

        {/* Ordered Items */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>
            Items Ordered ({order.items.length})
          </Text>

          {order.items.map((item, idx) => (
            <View
              key={`${item.productId}-${idx}`}
              style={[
                styles.itemRow,
                idx < order.items.length - 1 && styles.itemRowBorder,
              ]}>
              <ProductImage
                imageUrl={item.imageUrl}
                localImage={resolveProductImage(
                  item.productName,
                  item.category as ProductCategoryName,
                  item.imageKey
                )}
                productName={item.productName}
                category={item.category as ProductCategoryName}
                style={styles.itemImage}
                iconSize={24}
                showCategoryBadge={false}
              />
              <View style={styles.itemInfo}>
                <Text numberOfLines={2} style={styles.itemName}>
                  {item.productName}
                </Text>
                <Text style={styles.itemMeta}>
                  Qty: {item.quantity} × ₹{item.unitPrice.toLocaleString("en-IN")}
                </Text>
              </View>
              <Text style={styles.itemLineTotal}>
                ₹{item.lineTotal.toLocaleString("en-IN")}
              </Text>
            </View>
          ))}
        </View>

        {/* Price Summary */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Payment Summary</Text>
          <View style={styles.priceLine}>
            <Text style={styles.priceLabel}>Subtotal</Text>
            <Text style={styles.priceValue}>
              ₹{order.subtotal.toLocaleString("en-IN")}
            </Text>
          </View>
          <View style={styles.priceLine}>
            <Text style={styles.priceLabel}>Delivery Fee</Text>
            <Text style={styles.priceValue}>
              {order.deliveryFee === 0 ? "FREE" : `₹${order.deliveryFee}`}
            </Text>
          </View>
          <View style={[styles.priceLine, styles.totalPriceLine]}>
            <Text style={styles.totalLabel}>Total Amount</Text>
            <Text style={styles.totalValue}>
              ₹{order.totalAmount.toLocaleString("en-IN")}
            </Text>
          </View>
        </View>

        {order.status === "Pending" ? (
          <Pressable
            disabled={isCancelling}
            onPress={handleCancelOrder}
            style={styles.cancelButton}>
            <Text style={styles.cancelButtonText}>
              {isCancelling ? "Cancelling..." : "Cancel Pending Order"}
            </Text>
          </Pressable>
        ) : null}
      </AnimatedFadeIn>
      </ScrollView>

      <AppPopupModal
        visible={popupState.visible}
        title={popupState.title}
        message={popupState.message}
        variant={popupState.variant}
        confirmLabel={popupState.confirmLabel ?? "OK"}
        cancelLabel={popupState.cancelLabel}
        onConfirm={popupState.onConfirm}
        onClose={() => setPopupState((prev) => ({ ...prev, visible: false }))}
      />

      <RazorpayTestModal
        visible={Boolean(inAppRazorpayOrderId)}
        orderNumber={order.orderNumber}
        amountInInr={order.totalAmount}
        razorpayOrderId={inAppRazorpayOrderId ?? ""}
        customerName={order.shippingAddress.fullName}
        customerPhone={order.shippingAddress.phone}
        onSuccess={(razorpayPaymentId) => {
          const rzpOrderId = inAppRazorpayOrderId ?? undefined;
          setInAppRazorpayOrderId(null);
          setOrder((prev) =>
            prev
              ? {
                  ...prev,
                  paymentStatus: "Paid",
                  status: prev.status === "Pending" ? "Confirmed" : prev.status,
                  razorpayOrderId: rzpOrderId,
                  razorpayPaymentId,
                }
              : prev
          );
          setPopupState({
            visible: true,
            title: "Payment Successful",
            message: `Razorpay payment ${razorpayPaymentId} completed for order ${order.orderNumber}.`,
            variant: "success",
          });
        }}
        onDismiss={() => setInAppRazorpayOrderId(null)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: AQUAPURE_COLORS.background,
  },
  centerState: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: AQUAPURE_SPACING.xl,
    backgroundColor: AQUAPURE_COLORS.background,
    gap: AQUAPURE_SPACING.md,
  },
  loadingText: {
    fontSize: 13,
    color: AQUAPURE_COLORS.textMuted,
  },
  scrollContent: {
    padding: AQUAPURE_SPACING.lg,
    paddingBottom: AQUAPURE_SPACING.xxl,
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
  headerTopRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: 8,
  },
  headerMetaCol: {
    flex: 1,
    minWidth: 0,
  },
  orderNumber: {
    fontSize: 16,
    fontWeight: "800",
    color: AQUAPURE_COLORS.primary,
  },
  orderDate: {
    fontSize: 12,
    color: AQUAPURE_COLORS.textMuted,
    marginTop: 2,
  },
  statusBadge: {
    paddingHorizontal: AQUAPURE_SPACING.md,
    paddingVertical: 5,
    borderRadius: AQUAPURE_RADIUS.full,
  },
  activeBadge: {
    backgroundColor: AQUAPURE_COLORS.primaryLight,
  },
  cancelledBadge: {
    backgroundColor: AQUAPURE_COLORS.dangerBackground,
  },
  statusBadgeText: {
    fontSize: 12,
    fontWeight: "700",
  },
  activeBadgeText: {
    color: AQUAPURE_COLORS.primary,
  },
  cancelledBadgeText: {
    color: AQUAPURE_COLORS.danger,
  },
  paymentRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 6,
    marginTop: AQUAPURE_SPACING.md,
    paddingTop: AQUAPURE_SPACING.sm,
    borderTopWidth: 1,
    borderTopColor: AQUAPURE_COLORS.border,
  },
  paymentLabel: {
    flexShrink: 1,
    fontSize: 12,
    color: AQUAPURE_COLORS.textMuted,
  },
  paymentStatusText: {
    fontSize: 12,
    fontWeight: "700",
    color: AQUAPURE_COLORS.text,
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: "700",
    color: AQUAPURE_COLORS.text,
    marginBottom: AQUAPURE_SPACING.md,
  },
  cancelledBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: AQUAPURE_SPACING.sm,
    backgroundColor: AQUAPURE_COLORS.dangerBackground,
    padding: AQUAPURE_SPACING.md,
    borderRadius: AQUAPURE_RADIUS.md,
  },
  cancelledBannerText: {
    fontSize: 13,
    fontWeight: "600",
    color: AQUAPURE_COLORS.danger,
  },
  stepRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    minHeight: 36,
  },
  stepIndicatorCol: {
    alignItems: "center",
    width: 24,
    marginRight: AQUAPURE_SPACING.md,
  },
  stepDot: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: AQUAPURE_COLORS.border,
    backgroundColor: AQUAPURE_COLORS.secondary,
    alignItems: "center",
    justifyContent: "center",
  },
  stepDotCompleted: {
    borderColor: AQUAPURE_COLORS.primary,
    backgroundColor: AQUAPURE_COLORS.primary,
  },
  stepDotCurrent: {
    borderColor: AQUAPURE_COLORS.accent,
  },
  stepConnector: {
    width: 2,
    height: 18,
    backgroundColor: AQUAPURE_COLORS.border,
    marginVertical: 2,
  },
  stepConnectorCompleted: {
    backgroundColor: AQUAPURE_COLORS.primary,
  },
  stepTextCol: {
    flex: 1,
    paddingTop: 1,
  },
  stepTitle: {
    fontSize: 13,
    color: AQUAPURE_COLORS.textMuted,
    fontWeight: "500",
  },
  stepTitleCompleted: {
    color: AQUAPURE_COLORS.text,
    fontWeight: "700",
  },
  addressName: {
    fontSize: 14,
    fontWeight: "700",
    color: AQUAPURE_COLORS.text,
  },
  addressLine: {
    fontSize: 13,
    color: AQUAPURE_COLORS.textMuted,
    marginTop: 3,
  },
  addressPhone: {
    fontSize: 13,
    fontWeight: "600",
    color: AQUAPURE_COLORS.text,
    marginTop: 6,
  },
  itemRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: AQUAPURE_SPACING.sm,
  },
  itemRowBorder: {
    borderBottomWidth: 1,
    borderBottomColor: AQUAPURE_COLORS.border,
  },
  itemImage: {
    width: 56,
    height: 56,
    borderRadius: AQUAPURE_RADIUS.sm,
    marginRight: AQUAPURE_SPACING.md,
  },
  itemInfo: {
    flex: 1,
    minWidth: 0,
    paddingRight: AQUAPURE_SPACING.sm,
  },
  itemName: {
    fontSize: 13,
    fontWeight: "700",
    color: AQUAPURE_COLORS.text,
  },
  itemMeta: {
    fontSize: 12,
    color: AQUAPURE_COLORS.textMuted,
    marginTop: 2,
  },
  itemLineTotal: {
    fontSize: 13,
    fontWeight: "700",
    color: AQUAPURE_COLORS.primary,
  },
  priceLine: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 8,
    marginBottom: 6,
  },
  priceLabel: {
    fontSize: 13,
    color: AQUAPURE_COLORS.textMuted,
  },
  priceValue: {
    fontSize: 13,
    fontWeight: "600",
    color: AQUAPURE_COLORS.text,
  },
  totalPriceLine: {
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
  cancelButton: {
    borderWidth: 1,
    borderColor: AQUAPURE_COLORS.danger,
    backgroundColor: AQUAPURE_COLORS.dangerBackground,
    borderRadius: AQUAPURE_RADIUS.md,
    paddingVertical: 13,
    alignItems: "center",
    marginTop: AQUAPURE_SPACING.xs,
  },
  cancelButtonText: {
    color: AQUAPURE_COLORS.danger,
    fontSize: 14,
    fontWeight: "700",
  },
  razorpayIdText: {
    marginTop: 6,
    fontSize: 11,
    color: AQUAPURE_COLORS.textMuted,
  },
  paymentActionRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: AQUAPURE_SPACING.sm,
    marginTop: AQUAPURE_SPACING.sm,
  },
  payNowCol: {
    flexGrow: 2,
    minWidth: 180,
  },
  verifyStatusCol: {
    flexGrow: 1,
    minWidth: 130,
  },
  payNowButton: {
    flex: 1,
    backgroundColor: AQUAPURE_COLORS.primary,
    borderRadius: AQUAPURE_RADIUS.md,
    paddingVertical: 10,
    alignItems: "center",
  },
  payNowButtonText: {
    color: AQUAPURE_COLORS.secondary,
    fontSize: 13,
    fontWeight: "700",
  },
  verifyStatusButton: {
    borderWidth: 1,
    borderColor: AQUAPURE_COLORS.primary,
    backgroundColor: AQUAPURE_COLORS.primaryLight,
    borderRadius: AQUAPURE_RADIUS.md,
    paddingHorizontal: AQUAPURE_SPACING.md,
    paddingVertical: 10,
    alignItems: "center",
  },
  verifyStatusButtonText: {
    color: AQUAPURE_COLORS.primary,
    fontSize: 12,
    fontWeight: "700",
  },
});
