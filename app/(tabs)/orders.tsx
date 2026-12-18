/**
 * Customer Orders Screen (Stage 3: Live Firestore Order History)
 *
 * Fetches the signed-in customer's orders from the Cloud Firestore `orders`
 * collection, shows status & payment badges, and opens Order Tracking Details.
 */

import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect, useRouter } from "expo-router";
import { collection, onSnapshot, query, where } from "firebase/firestore";
import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";

import {
  AnimatedFadeIn,
  AnimatedPressable,
  useResponsiveLayout,
} from "../../components/aquapure/ResponsiveShell";
import { EmptyState } from "../../components/aquapure/SectionAndEmpty";
import {
  AQUAPURE_COLORS,
  AQUAPURE_RADIUS,
  AQUAPURE_SHADOW,
  AQUAPURE_SPACING,
} from "../../constants/aquapureTheme";
import { useAuth } from "../../context/AuthContext";
import { db, isFirebaseConfigured } from "../../services/firebaseConfig";
import { classifyFirebaseError } from "../../services/firebaseErrorHelper";
import {
  fetchCustomerOrdersFromFirestore,
  type CustomerOrder,
  type OrderStatus,
} from "../../services/orderService";

const ORDER_STATUS_STYLES: Record<
  OrderStatus,
  { color: string; background: string }
> = {
  Pending: {
    color: AQUAPURE_COLORS.warning,
    background: AQUAPURE_COLORS.warningBackground,
  },
  Confirmed: {
    color: AQUAPURE_COLORS.info,
    background: AQUAPURE_COLORS.infoBackground,
  },
  Processing: {
    color: AQUAPURE_COLORS.primary,
    background: AQUAPURE_COLORS.primaryLight,
  },
  Shipped: {
    color: AQUAPURE_COLORS.info,
    background: AQUAPURE_COLORS.infoBackground,
  },
  Delivered: {
    color: AQUAPURE_COLORS.success,
    background: AQUAPURE_COLORS.successBackground,
  },
  Cancelled: {
    color: AQUAPURE_COLORS.danger,
    background: AQUAPURE_COLORS.dangerBackground,
  },
};

export default function OrdersScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { currentUser, isAuthenticated } = useAuth();
  const { isTablet, mobileHorizontalPadding, containerStyle, narrowContainerStyle } =
    useResponsiveLayout();

  const [orderList, setOrderList] = useState<CustomerOrder[]>([]);
  const [isLoadingOrders, setIsLoadingOrders] = useState(false);
  const [ordersErrorTitle, setOrdersErrorTitle] = useState<string | null>(null);
  const [ordersErrorMessage, setOrdersErrorMessage] = useState<string | null>(
    null
  );

  const loadCustomerOrders = useCallback(async () => {
    if (!isAuthenticated || !currentUser) {
      setOrderList([]);
      setOrdersErrorTitle(null);
      setOrdersErrorMessage(null);
      return;
    }

    setIsLoadingOrders(true);
    setOrdersErrorTitle(null);
    setOrdersErrorMessage(null);

    try {
      const fetchedOrders = await fetchCustomerOrdersFromFirestore(
        currentUser.uid
      );
      setOrderList(fetchedOrders);
    } catch (error) {
      const classified = classifyFirebaseError(error);
      setOrdersErrorTitle(classified.title);
      setOrdersErrorMessage(classified.message);
    } finally {
      setIsLoadingOrders(false);
    }
  }, [currentUser, isAuthenticated]);

  useFocusEffect(
    useCallback(() => {
      loadCustomerOrders();
    }, [loadCustomerOrders])
  );

  useEffect(() => {
    if (!isFirebaseConfigured || !isAuthenticated || !currentUser) return;

    const ordersQuery = query(
      collection(db, "orders"),
      where("userId", "==", currentUser.uid)
    );
    const unsubscribe = onSnapshot(
      ordersQuery,
      () => {
        loadCustomerOrders();
      },
      () => undefined
    );

    return () => unsubscribe();
  }, [isAuthenticated, currentUser, loadCustomerOrders]);

  if (!isAuthenticated || !currentUser) {
    return (
      <SafeAreaView style={styles.safeArea} edges={["top"]}>
        <View style={[styles.headerBlock, narrowContainerStyle]}>
          <Text style={styles.screenTitle}>My Orders</Text>
          <Text style={styles.subtitleText}>
            Track your water purifier purchases and deliveries
          </Text>
        </View>

        <View style={[styles.centerEmptyWrap, narrowContainerStyle]}>
          <EmptyState
            iconName="receipt-outline"
            title="Sign In to View Orders"
            message="Sign in with your AquaPure customer account to view your order history and live delivery tracking."
            buttonLabel="Sign In / Register"
            onPressButton={() => router.push("/(auth)/login")}
          />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={["top"]}>
      <View
        style={[
          styles.headerBlock,
          containerStyle,
          !isTablet && { paddingHorizontal: mobileHorizontalPadding },
        ]}>
        <Text style={styles.screenTitle}>My Orders</Text>
        <Text style={styles.subtitleText}>
          Tap any order to view full details and tracking status
        </Text>
      </View>

      {isLoadingOrders && orderList.length === 0 ? (
        <View style={styles.centerEmptyWrap}>
          <ActivityIndicator size="large" color={AQUAPURE_COLORS.primary} />
          <Text style={styles.loadingText}>Loading your orders...</Text>
        </View>
      ) : ordersErrorMessage ? (
        <View style={styles.centerEmptyWrap}>
          <EmptyState
            iconName="cloud-offline-outline"
            title={ordersErrorTitle ?? "Could Not Load Orders"}
            message={ordersErrorMessage}
            buttonLabel="Retry"
            onPressButton={loadCustomerOrders}
          />
        </View>
      ) : (
        <FlatList
          data={orderList}
          keyExtractor={(item) => item.id}
          refreshing={isLoadingOrders}
          onRefresh={loadCustomerOrders}
          contentContainerStyle={[
            styles.listContent,
            containerStyle,
            !isTablet && {
              paddingHorizontal: mobileHorizontalPadding,
              paddingBottom: AQUAPURE_SPACING.xxl + insets.bottom,
            },
          ]}
          renderItem={({ item, index }) => {
            const badgeStyle = ORDER_STATUS_STYLES[item.status];
            const firstItemName =
              item.items[0]?.productName ?? "AquaPure Order";
            const totalUnits = item.items.reduce(
              (sum, entry) => sum + entry.quantity,
              0
            );

            return (
              <AnimatedFadeIn delay={Math.min(index, 6) * 40}>
              <AnimatedPressable
                onPress={() =>
                  router.push({
                    pathname: "/order/[id]",
                    params: { id: item.id },
                  })
                }
                style={styles.orderCard}>
                <View style={styles.topRow}>
                  <Text style={styles.orderNumber}>{item.orderNumber}</Text>
                  <View
                    style={[
                      styles.statusBadge,
                      { backgroundColor: badgeStyle.background },
                    ]}>
                    <Text
                      style={[styles.statusText, { color: badgeStyle.color }]}>
                      {item.status}
                    </Text>
                  </View>
                </View>

                <Text numberOfLines={2} style={styles.productName}>
                  {firstItemName}
                  {item.items.length > 1
                    ? ` + ${item.items.length - 1} more item(s)`
                    : ""}
                </Text>

                <Text style={styles.metaText}>
                  {item.createdAtLabel} • {totalUnits} unit(s) •{" "}
                  {item.shippingAddress.city || "Delivery"}
                </Text>

                <Text style={styles.paymentMetaText}>
                  Payment:{" "}
                  {item.paymentMethod === "cod" ? "Cash on Delivery" : "Razorpay"}{" "}
                  ({item.paymentStatus})
                </Text>

                <View style={styles.bottomRow}>
                  <Text style={styles.amountText}>
                    ₹{item.totalAmount.toLocaleString("en-IN")}
                  </Text>
                  <View style={styles.trackRow}>
                    <Ionicons
                      name="navigate-circle-outline"
                      size={16}
                      color={AQUAPURE_COLORS.primary}
                    />
                    <Text style={styles.trackLabel}>Track Order</Text>
                  </View>
                </View>
              </AnimatedPressable>
              </AnimatedFadeIn>
            );
          }}
          ListEmptyComponent={
            <EmptyState
              iconName="bag-outline"
              title="No Orders Placed Yet"
              message="Browse AquaPure purifiers, dispensers, and spare parts to place your first order."
              buttonLabel="Browse Products"
              onPressButton={() => router.push("/(tabs)/categories")}
            />
          }
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: AQUAPURE_COLORS.background,
  },
  headerBlock: {
    paddingHorizontal: AQUAPURE_SPACING.lg,
    paddingTop: AQUAPURE_SPACING.md,
    paddingBottom: AQUAPURE_SPACING.sm,
  },
  screenTitle: {
    fontSize: 22,
    fontWeight: "700",
    color: AQUAPURE_COLORS.text,
  },
  subtitleText: {
    fontSize: 12,
    color: AQUAPURE_COLORS.textMuted,
    marginTop: 4,
  },
  centerEmptyWrap: {
    flex: 1,
    justifyContent: "center",
    padding: AQUAPURE_SPACING.lg,
    gap: AQUAPURE_SPACING.md,
    alignItems: "center",
  },
  loadingText: {
    fontSize: 13,
    color: AQUAPURE_COLORS.textMuted,
  },
  listContent: {
    padding: AQUAPURE_SPACING.lg,
    flexGrow: 1,
  },
  orderCard: {
    backgroundColor: AQUAPURE_COLORS.secondary,
    borderRadius: AQUAPURE_RADIUS.lg,
    padding: AQUAPURE_SPACING.lg,
    marginBottom: AQUAPURE_SPACING.md,
    borderWidth: 1,
    borderColor: AQUAPURE_COLORS.border,
    ...AQUAPURE_SHADOW,
  },
  topRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
  },
  orderNumber: {
    flexShrink: 1,
    fontSize: 13,
    fontWeight: "700",
    color: AQUAPURE_COLORS.primary,
  },
  statusBadge: {
    flexShrink: 0,
    paddingHorizontal: AQUAPURE_SPACING.sm,
    paddingVertical: 4,
    borderRadius: AQUAPURE_RADIUS.full,
  },
  statusText: {
    fontSize: 11,
    fontWeight: "700",
  },
  productName: {
    fontSize: 15,
    fontWeight: "700",
    color: AQUAPURE_COLORS.text,
    marginTop: AQUAPURE_SPACING.sm,
  },
  metaText: {
    fontSize: 12,
    color: AQUAPURE_COLORS.textMuted,
    marginTop: 4,
  },
  paymentMetaText: {
    fontSize: 12,
    color: AQUAPURE_COLORS.textMuted,
    marginTop: 3,
  },
  bottomRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
    marginTop: AQUAPURE_SPACING.md,
    paddingTop: AQUAPURE_SPACING.sm,
    borderTopWidth: 1,
    borderTopColor: AQUAPURE_COLORS.border,
  },
  amountText: {
    fontSize: 16,
    fontWeight: "800",
    color: AQUAPURE_COLORS.text,
  },
  trackRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  trackLabel: {
    fontSize: 13,
    fontWeight: "700",
    color: AQUAPURE_COLORS.primary,
  },
});
