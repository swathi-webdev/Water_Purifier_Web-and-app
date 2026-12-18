/**
 * Shopping Cart Screen (Stage 3: Connected to Firestore Cart & Checkout)
 *
 * Allows customers to inspect cart items, adjust quantities with live stock
 * validation, remove items, view subtotal/delivery totals, and proceed to Checkout.
 */

import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React, { useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";

import { ProductImage } from "../../components/aquapure/ProductImage";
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
import { useCart } from "../../context/CartContext";
import { calculateOrderDeliveryFee } from "../../services/orderService";

export default function CartScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { isTablet, isCompactMobile, mobileHorizontalPadding, narrowContainerStyle } =
    useResponsiveLayout();
  const [popupState, setPopupState] = useState<{
    visible: boolean;
    title: string;
    message: string;
    variant: "success" | "error" | "info";
  }>({
    visible: false,
    title: "",
    message: "",
    variant: "info",
  });
  const {
    cartItems,
    isLoadingCart,
    cartSubtotal,
    increaseCartItemQuantity,
    decreaseCartItemQuantity,
    removeProductFromCart,
    clearCart,
    validateCartStock,
  } = useCart();

  const deliveryFee = calculateOrderDeliveryFee(cartSubtotal);
  const cartTotalAmount = cartSubtotal + deliveryFee;

  function handleProceedToCheckout() {
    const stockCheck = validateCartStock();
    if (!stockCheck.isValid) {
      setPopupState({
        visible: true,
        title: "Stock Issue",
        message: stockCheck.message ?? "Please review your cart.",
        variant: "error",
      });
      return;
    }

    router.push("/checkout");
  }

  function handleClearCart() {
    clearCart();
    setPopupState({
      visible: true,
      title: "Cart Cleared",
      message: "All items have been removed from your cart.",
      variant: "info",
    });
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={["top"]}>
      <View
        style={[
          styles.headerRow,
          narrowContainerStyle,
          !isTablet && { paddingHorizontal: mobileHorizontalPadding },
        ]}>
        <Text style={styles.screenTitle}>Your Cart</Text>
        {cartItems.length > 0 ? (
          <Pressable onPress={handleClearCart}>
            <Text style={styles.clearText}>Clear All</Text>
          </Pressable>
        ) : null}
      </View>

      {isLoadingCart && cartItems.length === 0 ? (
        <View style={styles.loadingWrap}>
          <ActivityIndicator size="large" color={AQUAPURE_COLORS.primary} />
          <Text style={styles.loadingText}>Loading your saved cart...</Text>
        </View>
      ) : (
        <FlatList
          data={cartItems}
          keyExtractor={(item) => item.product.id}
          contentContainerStyle={[
            styles.listContent,
            narrowContainerStyle,
            !isTablet && { paddingHorizontal: mobileHorizontalPadding },
          ]}
          renderItem={({ item, index }) => {
            const hasStockIssue =
              !item.product.isActive || item.quantity > item.product.stock;
            return (
              <AnimatedFadeIn
                delay={Math.min(index, 6) * 40}
                style={[styles.cartCard, isCompactMobile && styles.cartCardCompact]}>
                <ProductImage
                  imageUrl={item.product.imageUrl}
                  localImage={item.product.localImage}
                  productName={item.product.name}
                  category={item.product.category}
                  style={
                    isCompactMobile
                      ? { ...styles.itemImage, ...styles.itemImageCompact }
                      : styles.itemImage
                  }
                  iconSize={28}
                  showCategoryBadge={false}
                />

                <View style={styles.itemDetails}>
                  <Text numberOfLines={2} style={styles.itemTitle}>
                    {item.product.name}
                  </Text>
                  <Text style={styles.itemPrice}>
                    ₹{item.product.price.toLocaleString("en-IN")} each
                  </Text>
                  <Text
                    style={[
                      styles.stockHint,
                      hasStockIssue && styles.stockWarningText,
                    ]}>
                    {item.product.stock > 0
                      ? `${item.product.stock} unit(s) available`
                      : "Currently out of stock"}
                  </Text>

                  <View style={styles.controlsRow}>
                    <View style={styles.quantityBox}>
                      <Pressable
                        onPress={() => decreaseCartItemQuantity(item.product.id)}
                        style={styles.qtyButton}>
                        <Ionicons
                          name="remove"
                          size={16}
                          color={AQUAPURE_COLORS.text}
                        />
                      </Pressable>
                      <Text style={styles.qtyValue}>{item.quantity}</Text>
                      <Pressable
                        onPress={() => increaseCartItemQuantity(item.product.id)}
                        style={styles.qtyButton}>
                        <Ionicons
                          name="add"
                          size={16}
                          color={AQUAPURE_COLORS.text}
                        />
                      </Pressable>
                    </View>

                    <Pressable
                      onPress={() => removeProductFromCart(item.product.id)}
                      hitSlop={8}>
                      <Ionicons
                        name="trash-outline"
                        size={20}
                        color={AQUAPURE_COLORS.danger}
                      />
                    </Pressable>
                  </View>
                </View>
              </AnimatedFadeIn>
            );
          }}
          ListEmptyComponent={
            <EmptyState
              iconName="cart-outline"
              title="Your Cart is Empty"
              message="Explore AquaPure RO purifiers, water dispensers, membranes, and genuine filter cartridges."
              buttonLabel="Browse Products"
              onPressButton={() => router.push("/(tabs)/categories")}
            />
          }
        />
      )}

      {cartItems.length > 0 ? (
        <View
          style={[
            styles.summaryFooter,
            { paddingBottom: AQUAPURE_SPACING.md + insets.bottom },
          ]}>
          <View style={narrowContainerStyle}>
          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>Subtotal</Text>
            <Text style={styles.summaryValue}>
              ₹{cartSubtotal.toLocaleString("en-IN")}
            </Text>
          </View>
          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>Delivery Fee</Text>
            <Text style={styles.summaryValue}>
              {deliveryFee === 0 ? "FREE" : `₹${deliveryFee}`}
            </Text>
          </View>
          <View style={[styles.summaryRow, styles.totalRow]}>
            <Text style={styles.totalLabel}>Total Amount</Text>
            <Text style={styles.totalValue}>
              ₹{cartTotalAmount.toLocaleString("en-IN")}
            </Text>
          </View>

          <Text style={styles.paymentHintText}>
            Checkout supports Cash on Delivery & Razorpay
          </Text>

          <AnimatedButton
            title="Proceed to Checkout"
            variant="primary"
            onPress={handleProceedToCheckout}
          />
          </View>
        </View>
      ) : null}

      <AppPopupModal
        visible={popupState.visible}
        title={popupState.title}
        message={popupState.message}
        variant={popupState.variant}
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
  headerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: AQUAPURE_SPACING.lg,
    paddingTop: AQUAPURE_SPACING.md,
    paddingBottom: AQUAPURE_SPACING.sm,
  },
  screenTitle: {
    fontSize: 22,
    fontWeight: "700",
    color: AQUAPURE_COLORS.text,
  },
  clearText: {
    fontSize: 13,
    fontWeight: "600",
    color: AQUAPURE_COLORS.danger,
  },
  loadingWrap: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: AQUAPURE_SPACING.md,
  },
  loadingText: {
    fontSize: 13,
    color: AQUAPURE_COLORS.textMuted,
  },
  listContent: {
    padding: AQUAPURE_SPACING.lg,
    flexGrow: 1,
  },
  cartCard: {
    flexDirection: "row",
    alignItems: "flex-start",
    backgroundColor: AQUAPURE_COLORS.secondary,
    borderRadius: AQUAPURE_RADIUS.lg,
    padding: AQUAPURE_SPACING.md,
    marginBottom: AQUAPURE_SPACING.md,
    borderWidth: 1,
    borderColor: AQUAPURE_COLORS.border,
    ...AQUAPURE_SHADOW,
  },
  cartCardCompact: {
    padding: AQUAPURE_SPACING.sm + 2,
  },
  itemImage: {
    width: 82,
    height: 82,
    borderRadius: AQUAPURE_RADIUS.md,
    marginRight: AQUAPURE_SPACING.md,
  },
  itemImageCompact: {
    width: 72,
    height: 72,
    marginRight: AQUAPURE_SPACING.sm + 2,
  },
  itemDetails: {
    flex: 1,
    minWidth: 0,
    justifyContent: "space-between",
  },
  itemTitle: {
    fontSize: 14,
    fontWeight: "700",
    color: AQUAPURE_COLORS.text,
  },
  itemPrice: {
    fontSize: 14,
    fontWeight: "700",
    color: AQUAPURE_COLORS.primary,
    marginTop: 2,
  },
  stockHint: {
    fontSize: 11,
    color: AQUAPURE_COLORS.textMuted,
    marginTop: 2,
  },
  stockWarningText: {
    color: AQUAPURE_COLORS.danger,
    fontWeight: "600",
  },
  controlsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
    marginTop: AQUAPURE_SPACING.sm,
  },
  quantityBox: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: AQUAPURE_COLORS.background,
    borderRadius: AQUAPURE_RADIUS.sm,
    borderWidth: 1,
    borderColor: AQUAPURE_COLORS.border,
  },
  qtyButton: {
    paddingHorizontal: AQUAPURE_SPACING.md,
    paddingVertical: 5,
  },
  qtyValue: {
    fontSize: 13,
    fontWeight: "700",
    color: AQUAPURE_COLORS.text,
    minWidth: 20,
    textAlign: "center",
  },
  summaryFooter: {
    backgroundColor: AQUAPURE_COLORS.secondary,
    padding: AQUAPURE_SPACING.lg,
    borderTopWidth: 1,
    borderTopColor: AQUAPURE_COLORS.border,
  },
  summaryRow: {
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
  totalRow: {
    marginTop: 6,
    paddingTop: AQUAPURE_SPACING.sm,
    borderTopWidth: 1,
    borderTopColor: AQUAPURE_COLORS.border,
    marginBottom: AQUAPURE_SPACING.md,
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
  paymentHintText: {
    fontSize: 11,
    fontWeight: "600",
    color: AQUAPURE_COLORS.primaryDark,
    textAlign: "center",
    marginBottom: AQUAPURE_SPACING.sm,
  },
  checkoutButton: {
    backgroundColor: AQUAPURE_COLORS.primary,
    borderRadius: AQUAPURE_RADIUS.md,
    paddingVertical: 14,
    alignItems: "center",
  },
  checkoutButtonText: {
    color: AQUAPURE_COLORS.secondary,
    fontSize: 15,
    fontWeight: "700",
  },
});
