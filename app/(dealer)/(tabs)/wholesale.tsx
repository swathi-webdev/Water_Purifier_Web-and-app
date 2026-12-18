/**
 * Wholesale Catalog & Bulk Ordering Screen (Stage 5: Approved Dealers Only)
 *
 * Displays active Firestore products with wholesale dealer pricing,
 * bulk quantity selectors (-1, +1, +5), live bulk total calculation,
 * and submits wholesale bulk orders directly into Firestore `dealerOrders`.
 */

import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React, { useMemo, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Linking,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";

import {
  CategoryChips,
  type CategoryFilterValue,
} from "../../../components/aquapure/CategoryChips";
import { ProductImage } from "../../../components/aquapure/ProductImage";
import { RazorpayTestModal } from "../../../components/aquapure/RazorpayTestModal";
import {
  AnimatedButton,
  AnimatedFadeIn,
  AppPopupModal,
  useResponsiveLayout,
} from "../../../components/aquapure/ResponsiveShell";
import { SearchBar } from "../../../components/aquapure/SearchBar";
import { EmptyState } from "../../../components/aquapure/SectionAndEmpty";
import {
  AQUAPURE_COLORS,
  AQUAPURE_RADIUS,
  AQUAPURE_SHADOW,
  AQUAPURE_SPACING,
} from "../../../constants/aquapureTheme";
import { useAuth } from "../../../context/AuthContext";
import { useProducts } from "../../../context/ProductsContext";
import { placeDealerBulkOrderInFirestore } from "../../../services/dealerOrderService";
import { getFriendlyFirebaseErrorMessage } from "../../../services/firebaseErrorHelper";
import type { PaymentMethod } from "../../../services/orderService";
import { startRazorpayTestCheckout } from "../../../services/paymentService";

export default function DealerWholesaleScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { currentUser, userProfile } = useAuth();
  const { isTablet, mobileHorizontalPadding, containerStyle } =
    useResponsiveLayout();
  const {
    productList,
    isLoadingProducts,
    productsErrorTitle,
    productsErrorMessage,
    refreshProducts,
  } = useProducts();

  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] =
    useState<CategoryFilterValue>("All");
  const [bulkQuantities, setBulkQuantities] = useState<Record<string, number>>(
    {}
  );
  const [selectedPaymentMethod, setSelectedPaymentMethod] =
    useState<PaymentMethod>("cod");
  const [isSubmittingBulkOrder, setIsSubmittingBulkOrder] = useState(false);
  const [confirmModalVisible, setConfirmModalVisible] = useState(false);
  const [inAppRazorpaySession, setInAppRazorpaySession] = useState<{
    orderId: string;
    orderCode: string;
    totalAmount: number;
    razorpayOrderId: string;
  } | null>(null);
  const [popupState, setPopupState] = useState<{
    visible: boolean;
    title: string;
    message: string;
    variant: "success" | "error" | "info";
    navigateOnClose?: boolean;
  }>({
    visible: false,
    title: "",
    message: "",
    variant: "success",
  });

  const filteredProducts = useMemo(() => {
    const normalized = searchQuery.trim().toLowerCase();
    return productList.filter((product) => {
      const matchesCategory =
        selectedCategory === "All" || product.category === selectedCategory;
      const matchesQuery =
        normalized.length === 0 ||
        product.name.toLowerCase().includes(normalized) ||
        product.category.toLowerCase().includes(normalized);
      return matchesCategory && matchesQuery;
    });
  }, [productList, selectedCategory, searchQuery]);

  function adjustBulkQuantity(
    productId: string,
    maxStock: number,
    delta: number
  ) {
    if (maxStock <= 0 && delta > 0) {
      setPopupState({
        visible: true,
        title: "Out of Stock",
        message: "This wholesale SKU is currently out of stock.",
        variant: "error",
      });
      return;
    }

    setBulkQuantities((prev) => {
      const current = prev[productId] ?? 0;
      const nextValue = Math.max(0, Math.min(maxStock, current + delta));
      if (nextValue === current && delta > 0 && current >= maxStock) {
        setPopupState({
          visible: true,
          title: "Stock Limit",
          message: `Only ${maxStock} unit(s) available in stock.`,
          variant: "info",
        });
      }
      return { ...prev, [productId]: nextValue };
    });
  }

  const bulkSummary = useMemo(() => {
    let totalUnits = 0;
    let totalWholesaleAmount = 0;
    const selectedItems: Array<{ productId: string; quantity: number }> = [];

    for (const product of productList) {
      const qty = bulkQuantities[product.id] ?? 0;
      if (qty > 0) {
        totalUnits += qty;
        totalWholesaleAmount += qty * product.wholesalePrice;
        selectedItems.push({ productId: product.id, quantity: qty });
      }
    }

    return { totalUnits, totalWholesaleAmount, selectedItems };
  }, [productList, bulkQuantities]);

  async function confirmAndSubmitBulkOrder() {
    setConfirmModalVisible(false);
    if (!currentUser || !userProfile) {
      setPopupState({
        visible: true,
        title: "Sign In Required",
        message: "Please sign in again to place a bulk order.",
        variant: "error",
      });
      return;
    }

    setIsSubmittingBulkOrder(true);
    try {
      const createdOrder = await placeDealerBulkOrderInFirestore({
        dealerId: currentUser.uid,
        dealerName: userProfile.fullName,
        businessName: userProfile.businessName ?? userProfile.fullName,
        businessAddress: userProfile.businessAddress ?? "",
        dealerPhone: userProfile.phone,
        dealerEmail: userProfile.email,
        items: bulkSummary.selectedItems,
        paymentMethod: selectedPaymentMethod,
      });

      setBulkQuantities({});

      if (selectedPaymentMethod === "razorpay_pending") {
        try {
          const razorpaySession = await startRazorpayTestCheckout({
            aquapureOrderId: createdOrder.id,
            orderNumber: createdOrder.orderCode,
            amountInInr: createdOrder.totalAmount,
            customerName: userProfile.businessName ?? userProfile.fullName,
            customerEmail: userProfile.email,
            customerPhone: userProfile.phone,
          });
          if (razorpaySession.mode === "backend" && razorpaySession.checkoutUrl) {
            await Linking.openURL(razorpaySession.checkoutUrl);
            router.push("/(dealer)/(tabs)/bulk-orders");
            return;
          }

          setInAppRazorpaySession({
            orderId: createdOrder.id,
            orderCode: createdOrder.orderCode,
            totalAmount: createdOrder.totalAmount,
            razorpayOrderId: razorpaySession.razorpayOrderId,
          });
          return;
        } catch (paymentError) {
          const paymentMsg =
            paymentError instanceof Error
              ? paymentError.message
              : "Could not open Razorpay Checkout.";
          setPopupState({
            visible: true,
            title: "Bulk Order Saved — Payment Pending",
            message: `Order ${createdOrder.orderCode} was saved, but Razorpay could not open: ${paymentMsg}\n\nYou can pay anytime from Bulk Orders.`,
            variant: "info",
            navigateOnClose: true,
          });
          return;
        }
      }

      setPopupState({
        visible: true,
        title: "Bulk Order Placed!",
        message: `Wholesale order ${createdOrder.orderCode} (${createdOrder.totalUnits} units, ₹${createdOrder.totalAmount.toLocaleString("en-IN")}) has been submitted.`,
        variant: "success",
        navigateOnClose: true,
      });
    } catch (error) {
      setPopupState({
        visible: true,
        title: "Bulk Order Failed",
        message: getFriendlyFirebaseErrorMessage(error),
        variant: "error",
      });
    } finally {
      setIsSubmittingBulkOrder(false);
    }
  }

  function handlePlaceBulkOrder() {
    if (
      userProfile?.role !== "dealer" ||
      userProfile.dealerStatus !== "approved"
    ) {
      setPopupState({
        visible: true,
        title: "Access Restricted",
        message: "Only approved dealers can place wholesale bulk orders.",
        variant: "error",
      });
      return;
    }

    if (bulkSummary.selectedItems.length === 0) {
      setPopupState({
        visible: true,
        title: "No Items Selected",
        message: "Add quantities before placing an order.",
        variant: "info",
      });
      return;
    }

    setConfirmModalVisible(true);
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={["top"]}>
      <View
        style={[
          styles.topSection,
          containerStyle,
          !isTablet && { paddingHorizontal: mobileHorizontalPadding },
        ]}>
        <Text style={styles.screenTitle}>Wholesale Catalog</Text>
        <SearchBar
          value={searchQuery}
          onChangeText={setSearchQuery}
          placeholder="Search wholesale purifiers & spares..."
        />
        <View style={styles.chipsWrap}>
          <CategoryChips
            selectedCategory={selectedCategory}
            onSelectCategory={setSelectedCategory}
          />
        </View>
      </View>

      {isLoadingProducts && productList.length === 0 ? (
        <View style={styles.centerBox}>
          <ActivityIndicator size="large" color={AQUAPURE_COLORS.primaryDark} />
        </View>
      ) : productsErrorMessage ? (
        <View style={styles.centerBox}>
          <EmptyState
            iconName="cloud-offline-outline"
            title={productsErrorTitle ?? "Unable to Load Catalog"}
            message={productsErrorMessage}
            buttonLabel="Retry"
            onPressButton={refreshProducts}
          />
        </View>
      ) : (
        <FlatList
          data={filteredProducts}
          keyExtractor={(item) => item.id}
          refreshing={isLoadingProducts}
          onRefresh={refreshProducts}
          contentContainerStyle={[
            styles.listContent,
            containerStyle,
            !isTablet && {
              paddingHorizontal: mobileHorizontalPadding,
              paddingBottom: AQUAPURE_SPACING.xxl + insets.bottom,
            },
          ]}
          renderItem={({ item, index }) => {
            const qty = bulkQuantities[item.id] ?? 0;
            const isOutOfStock = !item.isActive || item.stock <= 0;

            return (
              <AnimatedFadeIn delay={Math.min(index, 6) * 35} style={styles.card}>
                <ProductImage
                  imageUrl={item.imageUrl}
                  localImage={item.localImage}
                  productName={item.name}
                  category={item.category}
                  style={styles.thumb}
                  iconSize={26}
                  showCategoryBadge={false}
                />

                <View style={styles.detailsCol}>
                  <Text numberOfLines={2} style={styles.name}>
                    {item.name}
                  </Text>
                  <Text style={styles.wholesalePrice}>
                    Dealer: ₹{item.wholesalePrice.toLocaleString("en-IN")}{" "}
                    <Text style={styles.mrpText}>
                      (MRP ₹{item.price.toLocaleString("en-IN")})
                    </Text>
                  </Text>
                  <Text
                    style={[
                      styles.stockText,
                      isOutOfStock && styles.outOfStockText,
                    ]}>
                    {isOutOfStock ? "Out of Stock" : `Stock: ${item.stock}`}
                  </Text>

                  <View style={styles.qtyRow}>
                    <Pressable
                      disabled={qty === 0 || isSubmittingBulkOrder}
                      onPress={() => adjustBulkQuantity(item.id, item.stock, -1)}
                      style={[
                        styles.qtyBtn,
                        qty === 0 && styles.qtyBtnDisabled,
                      ]}>
                      <Text style={styles.qtyBtnText}>-1</Text>
                    </Pressable>

                    <Text style={styles.qtyValue}>{qty}</Text>

                    <Pressable
                      disabled={isOutOfStock || isSubmittingBulkOrder}
                      onPress={() => adjustBulkQuantity(item.id, item.stock, 1)}
                      style={[
                        styles.qtyBtn,
                        isOutOfStock && styles.qtyBtnDisabled,
                      ]}>
                      <Text style={styles.qtyBtnText}>+1</Text>
                    </Pressable>

                    <Pressable
                      disabled={isOutOfStock || isSubmittingBulkOrder}
                      onPress={() => adjustBulkQuantity(item.id, item.stock, 5)}
                      style={[
                        styles.qtyBtnBoost,
                        isOutOfStock && styles.qtyBtnDisabled,
                      ]}>
                      <Text style={styles.qtyBtnBoostText}>+5</Text>
                    </Pressable>
                  </View>
                </View>
              </AnimatedFadeIn>
            );
          }}
          ListEmptyComponent={
            <EmptyState
              iconName="cube-outline"
              title="No Wholesale Products Found"
              message="Try clearing your search or refreshing Firestore products."
              buttonLabel="Refresh"
              onPressButton={refreshProducts}
            />
          }
        />
      )}

      {bulkSummary.totalUnits > 0 ? (
        <View
          style={[
            styles.bulkFooter,
            { paddingBottom: AQUAPURE_SPACING.md + insets.bottom },
          ]}>
          <View style={[styles.paymentToggleRow, containerStyle]}>
            <Pressable
              onPress={() => setSelectedPaymentMethod("cod")}
              style={[
                styles.paymentChip,
                selectedPaymentMethod === "cod" && styles.paymentChipActive,
              ]}>
              <Ionicons
                name={
                  selectedPaymentMethod === "cod" ? "radio-button-on" : "radio-button-off"
                }
                size={14}
                color={
                  selectedPaymentMethod === "cod"
                    ? AQUAPURE_COLORS.secondary
                    : AQUAPURE_COLORS.primaryDark
                }
              />
              <Text
                style={[
                  styles.paymentChipText,
                  selectedPaymentMethod === "cod" && styles.paymentChipTextActive,
                ]}>
                Cash on Delivery
              </Text>
            </Pressable>

            <Pressable
              onPress={() => setSelectedPaymentMethod("razorpay_pending")}
              style={[
                styles.paymentChip,
                selectedPaymentMethod === "razorpay_pending" &&
                  styles.paymentChipActive,
              ]}>
              <Ionicons
                name={
                  selectedPaymentMethod === "razorpay_pending"
                    ? "radio-button-on"
                    : "radio-button-off"
                }
                size={14}
                color={
                  selectedPaymentMethod === "razorpay_pending"
                    ? AQUAPURE_COLORS.secondary
                    : AQUAPURE_COLORS.primaryDark
                }
              />
              <Text
                style={[
                  styles.paymentChipText,
                  selectedPaymentMethod === "razorpay_pending" &&
                    styles.paymentChipTextActive,
                ]}>
                Razorpay
              </Text>
            </Pressable>
          </View>

          <View style={[styles.bulkFooterInner, containerStyle]}>
            <View style={styles.bulkSummaryCol}>
              <Text style={styles.footerUnits}>
                {bulkSummary.totalUnits} total units
              </Text>
              <Text style={styles.footerTotal}>
                ₹{bulkSummary.totalWholesaleAmount.toLocaleString("en-IN")}
              </Text>
            </View>
            <AnimatedButton
              title={
                selectedPaymentMethod === "razorpay_pending"
                  ? "Pay with Razorpay"
                  : "Place Bulk Order"
              }
              variant="primary"
              loading={isSubmittingBulkOrder}
              onPress={handlePlaceBulkOrder}
            />
          </View>
        </View>
      ) : null}

      <AppPopupModal
        visible={confirmModalVisible}
        title="Confirm Wholesale Bulk Order"
        message={`Place bulk order for ${bulkSummary.totalUnits} unit(s) totaling ₹${bulkSummary.totalWholesaleAmount.toLocaleString("en-IN")}?`}
        variant="info"
        confirmLabel="Confirm Order"
        cancelLabel="Review"
        onConfirm={confirmAndSubmitBulkOrder}
        onClose={() => setConfirmModalVisible(false)}
      />

      <AppPopupModal
        visible={popupState.visible}
        title={popupState.title}
        message={popupState.message}
        variant={popupState.variant}
        confirmLabel={popupState.navigateOnClose ? "View Bulk Orders" : "OK"}
        onClose={() => {
          const shouldNavigate = popupState.navigateOnClose;
          setPopupState((prev) => ({
            ...prev,
            visible: false,
            navigateOnClose: false,
          }));
          if (shouldNavigate) {
            router.push("/(dealer)/(tabs)/bulk-orders");
          }
        }}
      />

      <RazorpayTestModal
        visible={Boolean(inAppRazorpaySession)}
        orderNumber={inAppRazorpaySession?.orderCode ?? ""}
        amountInInr={inAppRazorpaySession?.totalAmount ?? 0}
        razorpayOrderId={inAppRazorpaySession?.razorpayOrderId ?? ""}
        customerName={
          userProfile?.businessName ?? userProfile?.fullName ?? "AquaPure Dealer"
        }
        customerPhone={userProfile?.phone ?? ""}
        onSuccess={(razorpayPaymentId) => {
          const orderCode = inAppRazorpaySession?.orderCode ?? "";
          setInAppRazorpaySession(null);
          setPopupState({
            visible: true,
            title: "Payment Successful",
            message: `Razorpay payment ${razorpayPaymentId} completed for wholesale order ${orderCode}.`,
            variant: "success",
            navigateOnClose: true,
          });
        }}
        onDismiss={() => {
          setInAppRazorpaySession(null);
          router.push("/(dealer)/(tabs)/bulk-orders");
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: AQUAPURE_COLORS.background,
  },
  topSection: {
    paddingHorizontal: AQUAPURE_SPACING.lg,
    paddingTop: AQUAPURE_SPACING.md,
    paddingBottom: AQUAPURE_SPACING.sm,
  },
  screenTitle: {
    fontSize: 22,
    fontWeight: "700",
    color: AQUAPURE_COLORS.text,
    marginBottom: AQUAPURE_SPACING.md,
  },
  chipsWrap: {
    marginTop: AQUAPURE_SPACING.sm,
  },
  centerBox: {
    flex: 1,
    justifyContent: "center",
    padding: AQUAPURE_SPACING.lg,
  },
  listContent: {
    paddingHorizontal: AQUAPURE_SPACING.lg,
    paddingBottom: AQUAPURE_SPACING.xxl,
    flexGrow: 1,
  },
  card: {
    flexDirection: "row",
    backgroundColor: AQUAPURE_COLORS.secondary,
    borderRadius: AQUAPURE_RADIUS.lg,
    padding: AQUAPURE_SPACING.md,
    marginBottom: AQUAPURE_SPACING.md,
    borderWidth: 1,
    borderColor: AQUAPURE_COLORS.border,
    ...AQUAPURE_SHADOW,
  },
  thumb: {
    width: 82,
    height: 92,
    marginRight: AQUAPURE_SPACING.md,
  },
  detailsCol: {
    flex: 1,
    minWidth: 0,
  },
  name: {
    fontSize: 14,
    fontWeight: "700",
    color: AQUAPURE_COLORS.text,
  },
  wholesalePrice: {
    fontSize: 14,
    fontWeight: "800",
    color: AQUAPURE_COLORS.primaryDark,
    marginTop: 4,
  },
  mrpText: {
    fontSize: 11,
    fontWeight: "500",
    color: AQUAPURE_COLORS.textLight,
  },
  stockText: {
    fontSize: 11,
    color: AQUAPURE_COLORS.textMuted,
    marginTop: 2,
  },
  outOfStockText: {
    color: AQUAPURE_COLORS.danger,
    fontWeight: "700",
  },
  qtyRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 8,
    marginTop: AQUAPURE_SPACING.sm,
  },
  qtyBtn: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: AQUAPURE_RADIUS.sm,
    backgroundColor: AQUAPURE_COLORS.background,
    borderWidth: 1,
    borderColor: AQUAPURE_COLORS.border,
  },
  qtyBtnDisabled: {
    opacity: 0.45,
  },
  qtyBtnText: {
    fontSize: 12,
    fontWeight: "700",
    color: AQUAPURE_COLORS.text,
  },
  qtyValue: {
    minWidth: 24,
    textAlign: "center",
    fontSize: 14,
    fontWeight: "700",
    color: AQUAPURE_COLORS.text,
  },
  qtyBtnBoost: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: AQUAPURE_RADIUS.sm,
    backgroundColor: AQUAPURE_COLORS.primaryLight,
  },
  qtyBtnBoostText: {
    fontSize: 12,
    fontWeight: "700",
    color: AQUAPURE_COLORS.primaryDark,
  },
  bulkFooter: {
    backgroundColor: AQUAPURE_COLORS.secondary,
    borderTopWidth: 1,
    borderTopColor: AQUAPURE_COLORS.border,
    padding: AQUAPURE_SPACING.lg,
  },
  paymentToggleRow: {
    flexDirection: "row",
    gap: 8,
    marginBottom: AQUAPURE_SPACING.sm,
  },
  paymentChip: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 7,
    paddingHorizontal: 10,
    borderRadius: AQUAPURE_RADIUS.full,
    borderWidth: 1,
    borderColor: AQUAPURE_COLORS.primaryDark,
    backgroundColor: AQUAPURE_COLORS.primaryLight,
  },
  paymentChipActive: {
    backgroundColor: AQUAPURE_COLORS.primaryDark,
  },
  paymentChipText: {
    fontSize: 12,
    fontWeight: "700",
    color: AQUAPURE_COLORS.primaryDark,
  },
  paymentChipTextActive: {
    color: AQUAPURE_COLORS.secondary,
  },
  bulkFooterInner: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: AQUAPURE_SPACING.sm,
  },
  bulkSummaryCol: {
    flex: 1,
    minWidth: 0,
  },
  footerUnits: {
    fontSize: 12,
    color: AQUAPURE_COLORS.textMuted,
    fontWeight: "600",
  },
  footerTotal: {
    fontSize: 18,
    fontWeight: "800",
    color: AQUAPURE_COLORS.primaryDark,
  },
  orderButton: {
    backgroundColor: AQUAPURE_COLORS.primaryDark,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: AQUAPURE_RADIUS.md,
    minWidth: 150,
    alignItems: "center",
  },
  orderButtonDisabled: {
    opacity: 0.7,
  },
  orderButtonText: {
    color: AQUAPURE_COLORS.secondary,
    fontSize: 14,
    fontWeight: "700",
  },
});
