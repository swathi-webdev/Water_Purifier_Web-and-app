/**
 * Dealer Bulk Orders Screen (Stage 5: Connected to Firestore `dealerOrders`)
 *
 * Shows wholesale bulk order history, itemized summaries, live status tracking
 * badges, pull-to-refresh, and cancelling Pending bulk orders.
 */

import { useRouter } from "expo-router";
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
  AppPopupModal,
  useResponsiveLayout,
} from "../../../components/aquapure/ResponsiveShell";
import { EmptyState } from "../../../components/aquapure/SectionAndEmpty";
import {
  AQUAPURE_COLORS,
  AQUAPURE_RADIUS,
  AQUAPURE_SHADOW,
  AQUAPURE_SPACING,
} from "../../../constants/aquapureTheme";
import { useAuth } from "../../../context/AuthContext";
import {
  cancelPendingDealerBulkOrder,
  fetchDealerBulkOrdersFromFirestore,
  subscribeDealerBulkOrdersFromFirestore,
  type DealerBulkOrder,
} from "../../../services/dealerOrderService";
import {
  classifyFirebaseError,
  getFriendlyFirebaseErrorMessage,
} from "../../../services/firebaseErrorHelper";
import type { OrderStatus } from "../../../services/orderService";

const DEALER_STATUS_STYLES: Record<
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
    color: AQUAPURE_COLORS.primaryDark,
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

export default function DealerBulkOrdersScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { currentUser } = useAuth();
  const { containerStyle } = useResponsiveLayout();

  const [bulkOrders, setBulkOrders] = useState<DealerBulkOrder[]>([]);
  const [isLoadingOrders, setIsLoadingOrders] = useState(true);
  const [errorTitle, setErrorTitle] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [pendingCancelOrder, setPendingCancelOrder] =
    useState<DealerBulkOrder | null>(null);
  const [popupState, setPopupState] = useState<{
    visible: boolean;
    title: string;
    message: string;
    variant: "success" | "error" | "info";
  }>({
    visible: false,
    title: "",
    message: "",
    variant: "success",
  });

  const loadBulkOrders = useCallback(async () => {
    if (!currentUser) {
      setBulkOrders([]);
      setIsLoadingOrders(false);
      return;
    }

    setIsLoadingOrders(true);
    setErrorTitle(null);
    setErrorMessage(null);

    try {
      const orders = await fetchDealerBulkOrdersFromFirestore(currentUser.uid);
      setBulkOrders(orders);
    } catch (error) {
      const classified = classifyFirebaseError(error);
      setErrorTitle(classified.title);
      setErrorMessage(classified.message);
    } finally {
      setIsLoadingOrders(false);
    }
  }, [currentUser]);

  useEffect(() => {
    if (!currentUser) {
      setBulkOrders([]);
      setIsLoadingOrders(false);
      return;
    }

    setIsLoadingOrders(true);
    setErrorTitle(null);
    setErrorMessage(null);

    const unsubscribe = subscribeDealerBulkOrdersFromFirestore(
      currentUser.uid,
      (orders) => {
        setBulkOrders(orders);
        setErrorTitle(null);
        setErrorMessage(null);
        setIsLoadingOrders(false);
      },
      (error) => {
        const classified = classifyFirebaseError(error);
        setErrorTitle(classified.title);
        setErrorMessage(classified.message);
        setIsLoadingOrders(false);
      }
    );

    return () => unsubscribe();
  }, [currentUser]);

  async function confirmCancelOrder() {
    if (!currentUser || !pendingCancelOrder) return;
    const targetOrder = pendingCancelOrder;
    setPendingCancelOrder(null);
    try {
      await cancelPendingDealerBulkOrder(targetOrder.id, currentUser.uid);
      setPopupState({
        visible: true,
        title: "Bulk Order Cancelled",
        message: `Wholesale order ${targetOrder.orderCode} has been cancelled.`,
        variant: "info",
      });
    } catch (error) {
      setPopupState({
        visible: true,
        title: "Could Not Cancel",
        message: getFriendlyFirebaseErrorMessage(error),
        variant: "error",
      });
    }
  }

  function handleCancelOrder(order: DealerBulkOrder) {
    if (!currentUser) return;
    setPendingCancelOrder(order);
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={["top"]}>
      <View style={[styles.header, containerStyle]}>
        <Text style={styles.title}>Bulk Order History</Text>
        <Text style={styles.subtitle}>
          Track wholesale shipments and payment status from AquaPure.
        </Text>
      </View>

      {isLoadingOrders && bulkOrders.length === 0 ? (
        <View style={styles.centerBox}>
          <ActivityIndicator size="large" color={AQUAPURE_COLORS.primaryDark} />
          <Text style={styles.loadingText}>Loading bulk orders...</Text>
        </View>
      ) : errorMessage ? (
        <View style={styles.centerBox}>
          <EmptyState
            iconName="cloud-offline-outline"
            title={errorTitle ?? "Unable to Load Bulk Orders"}
            message={errorMessage}
            buttonLabel="Retry"
            onPressButton={loadBulkOrders}
          />
        </View>
      ) : (
        <FlatList
          data={bulkOrders}
          keyExtractor={(item) => item.id}
          refreshing={isLoadingOrders}
          onRefresh={loadBulkOrders}
          contentContainerStyle={[
            styles.listContent,
            containerStyle,
            { paddingBottom: AQUAPURE_SPACING.xl + insets.bottom },
          ]}
          renderItem={({ item, index }) => {
            const statusStyle = DEALER_STATUS_STYLES[item.status];
            const summaryText = item.items
              .map((entry) => `${entry.quantity}x ${entry.productName}`)
              .join(" • ");

            return (
              <AnimatedFadeIn delay={Math.min(index, 6) * 40} style={styles.card}>
                <View style={styles.topRow}>
                  <Text style={styles.orderCode}>{item.orderCode}</Text>
                  <View
                    style={[
                      styles.statusPill,
                      { backgroundColor: statusStyle.background },
                    ]}>
                    <Text
                      style={[styles.statusText, { color: statusStyle.color }]}>
                      {item.status}
                    </Text>
                  </View>
                </View>

                <Text style={styles.summary}>{summaryText}</Text>

                <Text style={styles.metaText}>
                  {item.totalUnits} total units • Payment: {item.paymentStatus}
                </Text>

                <View style={styles.bottomRow}>
                  <Text style={styles.dateText}>{item.createdAtLabel}</Text>
                  <Text style={styles.amountText}>
                    ₹{item.totalAmount.toLocaleString("en-IN")}
                  </Text>
                </View>

                {item.status === "Pending" ? (
                  <Pressable
                    onPress={() => handleCancelOrder(item)}
                    style={styles.cancelLinkBtn}>
                    <Text style={styles.cancelLinkText}>Cancel Pending Order</Text>
                  </Pressable>
                ) : null}
              </AnimatedFadeIn>
            );
          }}
          ListEmptyComponent={
            <EmptyState
              iconName="layers-outline"
              title="No Bulk Orders Yet"
              message="Browse the Wholesale Catalog to select bulk quantities and place your first dealership order."
              buttonLabel="Open Wholesale Catalog"
              onPressButton={() => router.push("/(dealer)/(tabs)/wholesale")}
            />
          }
        />
      )}

      <AppPopupModal
        visible={Boolean(pendingCancelOrder)}
        title="Cancel Bulk Order"
        message={
          pendingCancelOrder
            ? `Cancel wholesale order ${pendingCancelOrder.orderCode}?`
            : ""
        }
        variant="info"
        confirmLabel="Cancel Order"
        cancelLabel="Keep Order"
        onConfirm={confirmCancelOrder}
        onClose={() => setPendingCancelOrder(null)}
      />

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
  header: {
    paddingHorizontal: AQUAPURE_SPACING.lg,
    paddingTop: AQUAPURE_SPACING.md,
    paddingBottom: AQUAPURE_SPACING.sm,
  },
  title: {
    fontSize: 22,
    fontWeight: "700",
    color: AQUAPURE_COLORS.text,
  },
  subtitle: {
    fontSize: 12,
    color: AQUAPURE_COLORS.textMuted,
    marginTop: 4,
  },
  centerBox: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: AQUAPURE_SPACING.lg,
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
  card: {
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
    justifyContent: "space-between",
    alignItems: "center",
  },
  orderCode: {
    fontSize: 14,
    fontWeight: "700",
    color: AQUAPURE_COLORS.primaryDark,
  },
  statusPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: AQUAPURE_RADIUS.full,
  },
  statusText: {
    fontSize: 11,
    fontWeight: "700",
  },
  summary: {
    fontSize: 13,
    color: AQUAPURE_COLORS.text,
    marginTop: AQUAPURE_SPACING.sm,
    lineHeight: 19,
  },
  metaText: {
    fontSize: 12,
    color: AQUAPURE_COLORS.textMuted,
    marginTop: 4,
  },
  bottomRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: AQUAPURE_SPACING.md,
    paddingTop: AQUAPURE_SPACING.sm,
    borderTopWidth: 1,
    borderTopColor: AQUAPURE_COLORS.border,
  },
  dateText: {
    fontSize: 12,
    color: AQUAPURE_COLORS.textMuted,
  },
  amountText: {
    fontSize: 15,
    fontWeight: "800",
    color: AQUAPURE_COLORS.text,
  },
  cancelLinkBtn: {
    marginTop: AQUAPURE_SPACING.sm,
    alignSelf: "flex-end",
    paddingVertical: 4,
  },
  cancelLinkText: {
    fontSize: 12,
    fontWeight: "700",
    color: AQUAPURE_COLORS.danger,
  },
});
