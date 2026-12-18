/**
 * Dealer Home Dashboard
 *
 * Dedicated home screen for approved dealers showing wholesale metrics,
 * dealer-specific offers, and quick-access wholesale products with dealer pricing.
 */

import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";

import { ProductImage } from "../../../components/aquapure/ProductImage";
import {
  AnimatedFadeIn,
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
import { useProducts } from "../../../context/ProductsContext";

export default function DealerHomeDashboard() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { userProfile } = useAuth();
  const { isTablet, isCompactMobile, mobileHorizontalPadding, containerStyle } =
    useResponsiveLayout();
  const { productList, isLoadingProducts, productsErrorMessage, refreshProducts } =
    useProducts();

  const businessShort =
    (userProfile?.businessName ?? userProfile?.fullName ?? "Partner")
      .trim()
      .split(/\s+/)[0] || "Partner";
  const previewWholesaleProducts = productList.slice(0, 6);

  return (
    <SafeAreaView style={styles.safeArea} edges={["top"]}>
      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          containerStyle,
          !isTablet && {
            paddingHorizontal: mobileHorizontalPadding,
            paddingBottom: AQUAPURE_SPACING.xxl + insets.bottom,
          },
        ]}>
        <AnimatedFadeIn>
        <View style={styles.headerRow}>
          <View style={styles.headerTextCol}>
            <Text style={styles.brandName}>AquaPure</Text>
            <Text numberOfLines={1} style={styles.brandSubtitle}>
              Wholesale Supply & Bulk Orders
            </Text>
          </View>
          <View style={styles.headerActions}>
            <Pressable
              onPress={() => router.push("/(dealer)/notifications")}
              style={styles.notifButton}>
              <Ionicons
                name="notifications-outline"
                size={21}
                color={AQUAPURE_COLORS.primary}
              />
            </Pressable>
            <Pressable
              onPress={() => router.push("/(dealer)/portal/business")}
              style={styles.partnerPill}>
              <Ionicons
                name="briefcase"
                size={15}
                color={AQUAPURE_COLORS.secondary}
              />
              <Text numberOfLines={1} style={styles.partnerPillText}>
                {businessShort}
              </Text>
            </Pressable>
          </View>
        </View>
        </AnimatedFadeIn>

        {/* Wholesale Summary Cards */}
        <View style={styles.statsRow}>
          <View style={[styles.statCard, isCompactMobile && styles.statCardCompact]}>
            <Text style={[styles.statValue, isCompactMobile && styles.statValueCompact]}>
              {productList.length}
            </Text>
            <Text style={styles.statLabel}>Wholesale Products</Text>
          </View>
          <View style={[styles.statCard, isCompactMobile && styles.statCardCompact]}>
            <Text style={[styles.statValue, isCompactMobile && styles.statValueCompact]}>
              25-40%
            </Text>
            <Text style={styles.statLabel}>Dealer Margin</Text>
          </View>
          <View style={[styles.statCard, isCompactMobile && styles.statCardCompact]}>
            <Text style={[styles.statValue, isCompactMobile && styles.statValueCompact]}>
              Active
            </Text>
            <Text style={styles.statLabel}>Account Status</Text>
          </View>
        </View>

        {/* Dealer-Specific Offers Shortcut */}
        <Pressable
          onPress={() => router.push("/(dealer)/offers")}
          style={styles.offersBanner}>
          <View style={styles.offerIconBox}>
            <Ionicons name="pricetag" size={22} color={AQUAPURE_COLORS.secondary} />
          </View>
          <View style={styles.offerTextCol}>
            <Text style={styles.offerTitle}>Dealer Bulk Slab Offers</Text>
            <Text style={styles.offerSubtitle}>
              Extra 5% off on 10+ RO units & wholesale filter carton rates
            </Text>
          </View>
          <Ionicons
            name="chevron-forward"
            size={20}
            color={AQUAPURE_COLORS.primaryDark}
          />
        </Pressable>

        {/* Wholesale Price Highlights */}
        <View style={styles.sectionHeaderRow}>
          <Text style={styles.sectionTitle}>Wholesale Price List</Text>
          <Pressable onPress={() => router.push("/(dealer)/portal/wholesale")}>
            <Text style={styles.seeAllText}>Order Bulk</Text>
          </Pressable>
        </View>

        {isLoadingProducts ? (
          <View style={styles.loadingBox}>
            <ActivityIndicator size="large" color={AQUAPURE_COLORS.primaryDark} />
            <Text style={styles.loadingText}>Loading wholesale catalog...</Text>
          </View>
        ) : productsErrorMessage ? (
          <EmptyState
            iconName="cloud-offline-outline"
            title="Unable to Load Wholesale Products"
            message={productsErrorMessage}
            buttonLabel="Retry"
            onPressButton={refreshProducts}
          />
        ) : previewWholesaleProducts.length === 0 ? (
          <EmptyState
            iconName="cube-outline"
            title="No Wholesale Products Available"
            message="Products will appear here once added to the Firestore products collection."
            buttonLabel="Refresh"
            onPressButton={refreshProducts}
          />
        ) : (
          previewWholesaleProducts.map((product) => (
            <Pressable
              key={product.id}
              onPress={() => router.push("/(dealer)/portal/wholesale")}
              style={styles.wholesaleCard}>
              <ProductImage
                imageUrl={product.imageUrl}
                localImage={product.localImage}
                productName={product.name}
                category={product.category}
                style={styles.productThumb}
                iconSize={28}
                showCategoryBadge={false}
              />

              <View style={styles.productInfoCol}>
                <Text numberOfLines={1} style={styles.categoryTag}>
                  {product.category}
                </Text>
                <Text numberOfLines={2} style={styles.productName}>
                  {product.name}
                </Text>
                <View style={styles.priceRow}>
                  <Text style={styles.wholesalePrice}>
                    Wholesale: ₹{product.wholesalePrice.toLocaleString("en-IN")}
                  </Text>
                  <Text style={styles.mrpPrice}>
                    MRP ₹{product.price.toLocaleString("en-IN")}
                  </Text>
                </View>
                <Text style={styles.stockText}>Available Stock: {product.stock}</Text>
              </View>
            </Pressable>
          ))
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: AQUAPURE_COLORS.background,
  },
  scrollContent: {
    padding: AQUAPURE_SPACING.lg,
    paddingBottom: AQUAPURE_SPACING.xxl,
  },
  headerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: AQUAPURE_SPACING.sm,
    marginBottom: AQUAPURE_SPACING.lg,
  },
  headerTextCol: {
    flex: 1,
    minWidth: 0,
    marginRight: AQUAPURE_SPACING.sm,
  },
  brandName: {
    fontSize: 24,
    fontWeight: "800",
    color: AQUAPURE_COLORS.primaryDark,
  },
  brandSubtitle: {
    fontSize: 12,
    color: AQUAPURE_COLORS.textMuted,
    marginTop: 2,
  },
  headerActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: AQUAPURE_SPACING.sm,
    flexShrink: 0,
  },
  notifButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: AQUAPURE_COLORS.secondary,
    borderWidth: 1,
    borderColor: AQUAPURE_COLORS.border,
    alignItems: "center",
    justifyContent: "center",
  },
  partnerPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    maxWidth: 124,
    backgroundColor: AQUAPURE_COLORS.primaryDark,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: AQUAPURE_RADIUS.full,
  },
  partnerPillText: {
    fontSize: 13,
    fontWeight: "700",
    color: AQUAPURE_COLORS.secondary,
    flexShrink: 1,
  },
  verifiedRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: AQUAPURE_SPACING.sm,
  },
  verifiedText: {
    fontSize: 12,
    fontWeight: "600",
    color: AQUAPURE_COLORS.successBackground,
  },
  statsRow: {
    flexDirection: "row",
    gap: AQUAPURE_SPACING.sm,
    marginBottom: AQUAPURE_SPACING.lg,
  },
  statCard: {
    flex: 1,
    minWidth: 0,
    backgroundColor: AQUAPURE_COLORS.secondary,
    borderRadius: AQUAPURE_RADIUS.md,
    padding: AQUAPURE_SPACING.md,
    alignItems: "center",
    borderWidth: 1,
    borderColor: AQUAPURE_COLORS.border,
  },
  statCardCompact: {
    paddingHorizontal: 6,
    paddingVertical: 10,
  },
  statValue: {
    fontSize: 17,
    fontWeight: "800",
    color: AQUAPURE_COLORS.primaryDark,
  },
  statValueCompact: {
    fontSize: 15,
  },
  statLabel: {
    fontSize: 11,
    color: AQUAPURE_COLORS.textMuted,
    marginTop: 2,
    textAlign: "center",
  },
  offersBanner: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: AQUAPURE_COLORS.primaryLight,
    borderRadius: AQUAPURE_RADIUS.lg,
    padding: AQUAPURE_SPACING.md,
    marginBottom: AQUAPURE_SPACING.xl,
    borderWidth: 1,
    borderColor: AQUAPURE_COLORS.accent,
  },
  offerIconBox: {
    width: 44,
    height: 44,
    borderRadius: AQUAPURE_RADIUS.md,
    backgroundColor: AQUAPURE_COLORS.primaryDark,
    alignItems: "center",
    justifyContent: "center",
    marginRight: AQUAPURE_SPACING.md,
  },
  offerTextCol: {
    flex: 1,
    minWidth: 0,
  },
  offerTitle: {
    fontSize: 14,
    fontWeight: "700",
    color: AQUAPURE_COLORS.primaryDark,
  },
  offerSubtitle: {
    fontSize: 12,
    color: AQUAPURE_COLORS.text,
    marginTop: 2,
  },
  sectionHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: AQUAPURE_SPACING.md,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: AQUAPURE_COLORS.text,
  },
  seeAllText: {
    fontSize: 13,
    fontWeight: "700",
    color: AQUAPURE_COLORS.primaryDark,
  },
  loadingBox: {
    paddingVertical: 32,
    alignItems: "center",
  },
  loadingText: {
    marginTop: 10,
    fontSize: 13,
    color: AQUAPURE_COLORS.textMuted,
  },
  wholesaleCard: {
    flexDirection: "row",
    backgroundColor: AQUAPURE_COLORS.secondary,
    borderRadius: AQUAPURE_RADIUS.lg,
    padding: AQUAPURE_SPACING.md,
    marginBottom: AQUAPURE_SPACING.md,
    borderWidth: 1,
    borderColor: AQUAPURE_COLORS.border,
    ...AQUAPURE_SHADOW,
  },
  productThumb: {
    width: 84,
    height: 92,
    marginRight: AQUAPURE_SPACING.md,
  },
  productInfoCol: {
    flex: 1,
    minWidth: 0,
    justifyContent: "space-between",
  },
  categoryTag: {
    fontSize: 10,
    fontWeight: "700",
    color: AQUAPURE_COLORS.accent,
    textTransform: "uppercase",
  },
  productName: {
    fontSize: 14,
    fontWeight: "700",
    color: AQUAPURE_COLORS.text,
    marginTop: 2,
  },
  priceRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 8,
    marginTop: 4,
  },
  wholesalePrice: {
    fontSize: 14,
    fontWeight: "800",
    color: AQUAPURE_COLORS.primaryDark,
  },
  mrpPrice: {
    fontSize: 11,
    color: AQUAPURE_COLORS.textLight,
    textDecorationLine: "line-through",
  },
  stockText: {
    fontSize: 11,
    color: AQUAPURE_COLORS.textMuted,
    marginTop: 3,
  },
});
