/**
 * Home Screen (Connected to Firebase Auth & Firestore Products)
 *
 * Displays the AquaPure header, search bar, promotional banners, 7 categories,
 * service booking shortcut, and live Firestore product shelves with loading,
 * empty, and error states.
 */

import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Animated,
  Easing,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { ProductCard } from "../../components/aquapure/ProductCard";
import {
  AnimatedFadeIn,
  AppPopupModal,
  useResponsiveLayout,
} from "../../components/aquapure/ResponsiveShell";
import { SearchBar } from "../../components/aquapure/SearchBar";
import { EmptyState, SectionHeader } from "../../components/aquapure/SectionAndEmpty";
import {
  AQUAPURE_COLORS,
  AQUAPURE_RADIUS,
  AQUAPURE_SHADOW,
  AQUAPURE_SPACING,
} from "../../constants/aquapureTheme";
import { useAuth } from "../../context/AuthContext";
import { useCart } from "../../context/CartContext";
import { useProducts } from "../../context/ProductsContext";
import {
  PRODUCT_CATEGORIES,
  PROMOTIONAL_BANNERS,
  type Product,
  type ProductCategoryName,
} from "../../data/catalogData";

const USE_NATIVE_DRIVER = Platform.OS !== "web";

export default function HomeScreen() {
  const router = useRouter();
  const { currentUser, userProfile, isAuthenticated } = useAuth();
  const { addProductToCart } = useCart();
  const { containerStyle } = useResponsiveLayout();
  const {
    productList,
    isLoadingProducts,
    productsErrorTitle,
    productsErrorCategory,
    productsErrorMessage,
    refreshProducts,
  } = useProducts();

  const [homeSearchText, setHomeSearchText] = useState("");
  const [addedPopupProduct, setAddedPopupProduct] = useState<string | null>(null);
  const welcomeOpacity = useRef(new Animated.Value(0)).current;
  const welcomeTranslateY = useRef(new Animated.Value(12)).current;

  const customerDisplayName = useMemo(() => {
    const rawFull = (userProfile?.fullName ?? "").trim();
    if (
      rawFull &&
      rawFull !== "AquaPure Customer" &&
      rawFull !== "AquaPure User"
    ) {
      return rawFull;
    }
    const rawDisplay = (currentUser?.displayName ?? "").trim();
    if (rawDisplay) return rawDisplay;
    const emailPrefix = (userProfile?.email || currentUser?.email || "")
      .split("@")[0]
      ?.trim();
    return emailPrefix || "Customer";
  }, [userProfile?.fullName, userProfile?.email, currentUser?.displayName, currentUser?.email]);

  const customerInitial = customerDisplayName.charAt(0).toUpperCase() || "A";

  useEffect(() => {
    welcomeOpacity.setValue(0);
    welcomeTranslateY.setValue(12);
    Animated.parallel([
      Animated.timing(welcomeOpacity, {
        toValue: 1,
        duration: 420,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: USE_NATIVE_DRIVER,
      }),
      Animated.timing(welcomeTranslateY, {
        toValue: 0,
        duration: 420,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: USE_NATIVE_DRIVER,
      }),
    ]).start();
  }, [isAuthenticated, customerDisplayName, welcomeOpacity, welcomeTranslateY]);

  // Build Home shelves from Firestore products; fall back to slicing active items
  // if manually added Firestore products do not yet have featured/popular flags.
  const featuredProducts = useMemo(() => {
    const flagged = productList.filter((product) => product.isFeatured);
    return (flagged.length > 0 ? flagged : productList).slice(0, 8);
  }, [productList]);

  const popularProducts = useMemo(() => {
    const flagged = productList.filter((product) => product.isPopular);
    return (flagged.length > 0 ? flagged : productList).slice(0, 8);
  }, [productList]);

  const recentlyAddedProducts = useMemo(() => {
    const flagged = productList.filter((product) => product.isRecentlyAdded);
    return (flagged.length > 0 ? flagged : [...productList].reverse()).slice(0, 8);
  }, [productList]);

  function openProductDetails(product: Product) {
    router.push({
      pathname: "/product/[id]",
      params: { id: product.id },
    });
  }

  function handleQuickAddToCart(product: Product) {
    const added = addProductToCart(product, 1);
    if (added) {
      setAddedPopupProduct(product.name);
    }
  }

  function navigateToCategories(category?: ProductCategoryName, search?: string) {
    router.push({
      pathname: "/(tabs)/categories",
      params: {
        ...(category ? { category } : {}),
        ...(search ? { search } : {}),
      },
    });
  }

  function handleSearchSubmit() {
    navigateToCategories(undefined, homeSearchText.trim());
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={["top"]}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={isLoadingProducts}
            onRefresh={refreshProducts}
            tintColor={AQUAPURE_COLORS.primary}
          />
        }
        contentContainerStyle={[styles.scrollContent, containerStyle]}>
        {/* Top Brand Header */}
        <View style={styles.headerRow}>
          <View style={styles.headerTextCol}>
            <Text style={styles.brandName}>AquaPure</Text>
            <Text numberOfLines={1} style={styles.brandSubtitle}>
              {isAuthenticated
                ? `Welcome, ${customerDisplayName}`
                : "Trusted Water Purifiers & Spares"}
            </Text>
          </View>

          <View style={styles.headerActions}>
            <Pressable
              onPress={() => router.push("/notifications")}
              style={styles.iconCircleButton}>
              <Ionicons
                name="notifications-outline"
                size={22}
                color={AQUAPURE_COLORS.primary}
              />
              <View style={styles.unreadDot} />
            </Pressable>

            <Pressable
              onPress={() =>
                router.push(isAuthenticated ? "/(tabs)/profile" : "/(auth)/login")
              }
              style={styles.signInPill}>
              <Ionicons
                name="person-circle-outline"
                size={18}
                color={AQUAPURE_COLORS.primary}
              />
              <Text style={styles.signInPillText}>
                {isAuthenticated ? "Account" : "Sign In"}
              </Text>
            </Pressable>
          </View>
        </View>

        {/* Animated Customer Welcome Banner */}
        <Animated.View
          style={[
            styles.welcomeCard,
            {
              opacity: welcomeOpacity,
              transform: [{ translateY: welcomeTranslateY }],
            },
          ]}>
          <View style={styles.welcomeDecorOrb} />
          <View style={styles.welcomeAvatarCircle}>
            {isAuthenticated ? (
              <Text style={styles.welcomeAvatarText}>{customerInitial}</Text>
            ) : (
              <Ionicons name="water" size={22} color={AQUAPURE_COLORS.primary} />
            )}
          </View>
          <View style={styles.welcomeTextCol}>
            <View style={styles.welcomeTagRow}>
              <Ionicons
                name="sparkles"
                size={12}
                color={AQUAPURE_COLORS.primaryLight}
              />
              <Text style={styles.welcomeTagText}>
                {isAuthenticated ? "VERIFIED CUSTOMER" : "WELCOME TO AQUAPURE"}
              </Text>
            </View>
            <Text numberOfLines={1} style={styles.welcomeTitle}>
              {isAuthenticated
                ? `Hello, ${customerDisplayName}!`
                : "Pure Water for Your Home"}
            </Text>
            <Text numberOfLines={1} style={styles.welcomeSubtitle}>
              {isAuthenticated
                ? "Explore RO & UV purifiers, filters, and service plans"
                : "Sign in to track orders, saved addresses & warranty"}
            </Text>
          </View>
          <Pressable
            onPress={() =>
              router.push(isAuthenticated ? "/(tabs)/orders" : "/(auth)/login")
            }
            style={styles.welcomeActionBtn}>
            <Text style={styles.welcomeActionText}>
              {isAuthenticated ? "Orders" : "Sign In"}
            </Text>
          </Pressable>
        </Animated.View>

        {/* Search Bar */}
        <View style={styles.searchSection}>
          <SearchBar
            value={homeSearchText}
            onChangeText={setHomeSearchText}
            onSubmitSearch={handleSearchSubmit}
          />
        </View>

        {/* Promotional Banners */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.bannersList}>
          {PROMOTIONAL_BANNERS.map((banner) => (
            <Pressable
              key={banner.id}
              onPress={() => navigateToCategories(banner.targetCategory)}
              style={[styles.bannerCard, { backgroundColor: banner.backgroundColor }]}>
              <View style={styles.bannerBadge}>
                <Text style={styles.bannerBadgeText}>{banner.badgeText}</Text>
              </View>
              <Text style={styles.bannerTitle}>{banner.title}</Text>
              <Text style={styles.bannerSubtitle}>{banner.subtitle}</Text>
              <View style={styles.bannerCtaRow}>
                <Text style={styles.bannerCtaText}>Explore Collection</Text>
                <Ionicons
                  name="arrow-forward"
                  size={15}
                  color={AQUAPURE_COLORS.secondary}
                />
              </View>
            </Pressable>
          ))}
        </ScrollView>

        {/* 7 Product Categories */}
        <View style={styles.sectionBlock}>
          <SectionHeader
            title="Shop by Category"
            actionLabel="View All"
            onPressAction={() => navigateToCategories()}
          />
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.categoriesScroll}>
            {PRODUCT_CATEGORIES.map((category) => (
              <Pressable
                key={category.id}
                onPress={() => navigateToCategories(category.name)}
                style={styles.categoryTile}>
                <View
                  style={[
                    styles.categoryIconCircle,
                    { backgroundColor: `${category.tintColor}18` },
                  ]}>
                  <Ionicons
                    name={category.iconName as keyof typeof Ionicons.glyphMap}
                    size={24}
                    color={category.tintColor}
                  />
                </View>
                <Text numberOfLines={2} style={styles.categoryTileLabel}>
                  {category.shortLabel}
                </Text>
              </Pressable>
            ))}
          </ScrollView>
        </View>

        {/* Service Booking Shortcut */}
        <AnimatedFadeIn delay={90}>
        <Pressable
          onPress={() => router.push("/service-booking")}
          style={styles.serviceShortcutCard}>
          <View style={styles.serviceIconBox}>
            <Ionicons name="build-outline" size={26} color={AQUAPURE_COLORS.secondary} />
          </View>
          <View style={styles.serviceTextCol}>
            <Text style={styles.serviceTitle}>Book Service — Installation &amp; Repair</Text>
            <Text style={styles.serviceSubtitle}>
              Select your purchased purifier &amp; schedule a technician visit.
            </Text>
          </View>
          <View style={styles.bookServiceBadge}>
            <Text style={styles.bookServiceBadgeText}>Book Service</Text>
          </View>
        </Pressable>
        </AnimatedFadeIn>

        {/* Firestore Products Loading / Error / Empty / Content States */}
        {isLoadingProducts ? (
          <View style={styles.stateBox}>
            <ActivityIndicator size="large" color={AQUAPURE_COLORS.primary} />
            <Text style={styles.stateText}>Loading AquaPure products from Firestore...</Text>
          </View>
        ) : productsErrorMessage ? (
          <View style={styles.sectionBlock}>
            <EmptyState
              iconName={
                productsErrorCategory === "config"
                  ? "settings-outline"
                  : productsErrorCategory === "permission"
                    ? "lock-closed-outline"
                    : productsErrorCategory === "network"
                      ? "cloud-offline-outline"
                      : "alert-circle-outline"
              }
              title={productsErrorTitle ?? "Unable to Load Products"}
              message={productsErrorMessage}
              buttonLabel="Retry"
              onPressButton={refreshProducts}
            />
          </View>
        ) : productList.length === 0 ? (
          <View style={styles.sectionBlock}>
            <EmptyState
              iconName="cube-outline"
              title="No Products in Firestore Yet"
              message="Your Firestore products collection is currently empty. Open the Categories tab to upload the sample catalog or add products in Firebase Console."
              buttonLabel="Open Categories"
              onPressButton={() => navigateToCategories()}
            />
          </View>
        ) : (
          <>
            <AnimatedFadeIn delay={140} style={styles.sectionBlock}>
              <SectionHeader
                title="Featured Products"
                actionLabel="See All"
                onPressAction={() => navigateToCategories()}
              />
              <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                {featuredProducts.map((product) => (
                  <ProductCard
                    key={product.id}
                    product={product}
                    variant="horizontal"
                    onPressProduct={openProductDetails}
                    onAddToCart={handleQuickAddToCart}
                  />
                ))}
              </ScrollView>
            </AnimatedFadeIn>

            <AnimatedFadeIn delay={200} style={styles.sectionBlock}>
              <SectionHeader
                title="Popular Products"
                actionLabel="See All"
                onPressAction={() => navigateToCategories()}
              />
              <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                {popularProducts.map((product) => (
                  <ProductCard
                    key={product.id}
                    product={product}
                    variant="horizontal"
                    onPressProduct={openProductDetails}
                    onAddToCart={handleQuickAddToCart}
                  />
                ))}
              </ScrollView>
            </AnimatedFadeIn>

            <AnimatedFadeIn delay={260} style={styles.sectionBlock}>
              <SectionHeader
                title="Recently Added"
                actionLabel="See All"
                onPressAction={() => navigateToCategories()}
              />
              <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                {recentlyAddedProducts.map((product) => (
                  <ProductCard
                    key={product.id}
                    product={product}
                    variant="horizontal"
                    onPressProduct={openProductDetails}
                    onAddToCart={handleQuickAddToCart}
                  />
                ))}
              </ScrollView>
            </AnimatedFadeIn>
          </>
        )}
      </ScrollView>

      <AppPopupModal
        visible={Boolean(addedPopupProduct)}
        title="Added to Cart"
        message={
          addedPopupProduct
            ? `${addedPopupProduct} has been added to your cart.`
            : ""
        }
        variant="success"
        onClose={() => setAddedPopupProduct(null)}
      />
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
    marginBottom: AQUAPURE_SPACING.md,
  },
  headerTextCol: {
    flex: 1,
    marginRight: AQUAPURE_SPACING.sm,
  },
  brandName: {
    fontSize: 24,
    fontWeight: "800",
    color: AQUAPURE_COLORS.primary,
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
  },
  iconCircleButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: AQUAPURE_COLORS.secondary,
    borderWidth: 1,
    borderColor: AQUAPURE_COLORS.border,
    alignItems: "center",
    justifyContent: "center",
  },
  unreadDot: {
    position: "absolute",
    top: 8,
    right: 9,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: AQUAPURE_COLORS.danger,
  },
  signInPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: AQUAPURE_COLORS.primaryLight,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: AQUAPURE_RADIUS.full,
  },
  signInPillText: {
    fontSize: 13,
    fontWeight: "600",
    color: AQUAPURE_COLORS.primary,
  },
  searchSection: {
    marginBottom: AQUAPURE_SPACING.lg,
  },
  welcomeCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: AQUAPURE_COLORS.primaryDark,
    borderRadius: AQUAPURE_RADIUS.lg,
    padding: AQUAPURE_SPACING.md,
    marginBottom: AQUAPURE_SPACING.md,
    overflow: "hidden",
    gap: AQUAPURE_SPACING.md,
    ...AQUAPURE_SHADOW,
  },
  welcomeDecorOrb: {
    position: "absolute",
    right: -28,
    top: -32,
    width: 110,
    height: 110,
    borderRadius: 55,
    backgroundColor: "rgba(255,255,255,0.09)",
  },
  welcomeAvatarCircle: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: AQUAPURE_COLORS.secondary,
    alignItems: "center",
    justifyContent: "center",
  },
  welcomeAvatarText: {
    fontSize: 19,
    fontWeight: "800",
    color: AQUAPURE_COLORS.primary,
  },
  welcomeTextCol: {
    flex: 1,
  },
  welcomeTagRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginBottom: 2,
  },
  welcomeTagText: {
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 0.6,
    color: AQUAPURE_COLORS.primaryLight,
  },
  welcomeTitle: {
    fontSize: 16,
    fontWeight: "800",
    color: AQUAPURE_COLORS.secondary,
  },
  welcomeSubtitle: {
    fontSize: 11,
    color: AQUAPURE_COLORS.primaryLight,
    marginTop: 2,
  },
  welcomeActionBtn: {
    backgroundColor: AQUAPURE_COLORS.secondary,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: AQUAPURE_RADIUS.full,
  },
  welcomeActionText: {
    fontSize: 12,
    fontWeight: "700",
    color: AQUAPURE_COLORS.primaryDark,
  },
  bannersList: {
    paddingBottom: AQUAPURE_SPACING.sm,
    gap: AQUAPURE_SPACING.md,
  },
  bannerCard: {
    width: 288,
    borderRadius: AQUAPURE_RADIUS.lg,
    padding: AQUAPURE_SPACING.lg,
    marginRight: AQUAPURE_SPACING.md,
  },
  bannerBadge: {
    alignSelf: "flex-start",
    backgroundColor: "rgba(255,255,255,0.22)",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: AQUAPURE_RADIUS.full,
    marginBottom: AQUAPURE_SPACING.sm,
  },
  bannerBadgeText: {
    color: AQUAPURE_COLORS.secondary,
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 0.4,
  },
  bannerTitle: {
    color: AQUAPURE_COLORS.secondary,
    fontSize: 18,
    fontWeight: "700",
  },
  bannerSubtitle: {
    color: AQUAPURE_COLORS.primaryLight,
    fontSize: 12,
    marginTop: 6,
    lineHeight: 17,
  },
  bannerCtaRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: AQUAPURE_SPACING.md,
  },
  bannerCtaText: {
    color: AQUAPURE_COLORS.secondary,
    fontSize: 13,
    fontWeight: "600",
  },
  sectionBlock: {
    marginTop: AQUAPURE_SPACING.xl,
  },
  categoriesScroll: {
    gap: AQUAPURE_SPACING.md,
  },
  categoryTile: {
    width: 84,
    backgroundColor: AQUAPURE_COLORS.secondary,
    borderRadius: AQUAPURE_RADIUS.md,
    paddingVertical: AQUAPURE_SPACING.md,
    paddingHorizontal: AQUAPURE_SPACING.xs,
    alignItems: "center",
    borderWidth: 1,
    borderColor: AQUAPURE_COLORS.border,
  },
  categoryIconCircle: {
    width: 46,
    height: 46,
    borderRadius: 23,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 8,
  },
  categoryTileLabel: {
    fontSize: 11,
    fontWeight: "600",
    color: AQUAPURE_COLORS.text,
    textAlign: "center",
  },
  serviceShortcutCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: AQUAPURE_COLORS.secondary,
    borderRadius: AQUAPURE_RADIUS.lg,
    padding: AQUAPURE_SPACING.md,
    marginTop: AQUAPURE_SPACING.xl,
    borderWidth: 1,
    borderColor: AQUAPURE_COLORS.primaryLight,
    ...AQUAPURE_SHADOW,
  },
  serviceIconBox: {
    width: 48,
    height: 48,
    borderRadius: AQUAPURE_RADIUS.md,
    backgroundColor: AQUAPURE_COLORS.accent,
    alignItems: "center",
    justifyContent: "center",
    marginRight: AQUAPURE_SPACING.md,
  },
  serviceTextCol: {
    flex: 1,
  },
  serviceTitle: {
    fontSize: 14,
    fontWeight: "700",
    color: AQUAPURE_COLORS.text,
  },
  serviceSubtitle: {
    fontSize: 12,
    color: AQUAPURE_COLORS.textMuted,
    marginTop: 2,
    lineHeight: 16,
  },
  bookServiceBadge: {
    backgroundColor: AQUAPURE_COLORS.primary,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: AQUAPURE_RADIUS.full,
    marginLeft: AQUAPURE_SPACING.sm,
  },
  bookServiceBadgeText: {
    color: AQUAPURE_COLORS.secondary,
    fontSize: 12,
    fontWeight: "700",
  },
  stateBox: {
    paddingVertical: 40,
    alignItems: "center",
    justifyContent: "center",
  },
  stateText: {
    marginTop: AQUAPURE_SPACING.md,
    fontSize: 13,
    color: AQUAPURE_COLORS.textMuted,
  },
});
