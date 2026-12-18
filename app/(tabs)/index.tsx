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
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";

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
  const insets = useSafeAreaInsets();
  const { currentUser, userProfile, isAuthenticated } = useAuth();
  const { addProductToCart } = useCart();
  const {
    isTablet,
    isCompactMobile,
    mobileHorizontalPadding,
    bannerCardWidth,
    categoryTileWidth,
    containerStyle,
  } = useResponsiveLayout();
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
  const welcomeTranslateY = useRef(new Animated.Value(14)).current;
  const welcomeScale = useRef(new Animated.Value(0.97)).current;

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
  const customerFirstName = customerDisplayName.split(/\s+/)[0] || customerDisplayName;

  useEffect(() => {
    welcomeOpacity.setValue(0);
    welcomeTranslateY.setValue(14);
    welcomeScale.setValue(0.97);
    Animated.parallel([
      Animated.timing(welcomeOpacity, {
        toValue: 1,
        duration: 460,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: USE_NATIVE_DRIVER,
      }),
      Animated.timing(welcomeTranslateY, {
        toValue: 0,
        duration: 460,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: USE_NATIVE_DRIVER,
      }),
      Animated.spring(welcomeScale, {
        toValue: 1,
        friction: 8,
        tension: 60,
        useNativeDriver: USE_NATIVE_DRIVER,
      }),
    ]).start();
  }, [isAuthenticated, customerDisplayName, welcomeOpacity, welcomeTranslateY, welcomeScale]);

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
        contentContainerStyle={[
          styles.scrollContent,
          containerStyle,
          !isTablet && {
            paddingHorizontal: mobileHorizontalPadding,
            paddingBottom: AQUAPURE_SPACING.xl + insets.bottom,
          },
        ]}>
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
              style={[
                styles.signInPill,
                isAuthenticated && styles.signedInHeaderPill,
              ]}>
              <Ionicons
                name={isAuthenticated ? "person-circle" : "person-circle-outline"}
                size={18}
                color={
                  isAuthenticated
                    ? AQUAPURE_COLORS.secondary
                    : AQUAPURE_COLORS.primary
                }
              />
              <Text
                numberOfLines={1}
                style={[
                  styles.signInPillText,
                  isAuthenticated && styles.signedInHeaderPillText,
                ]}>
                {isAuthenticated ? customerFirstName : "Sign In"}
              </Text>
            </Pressable>
          </View>
        </View>

        {/* Clean Animated Welcome Card */}
        <Animated.View
          style={[
            styles.welcomeCard,
            isCompactMobile && styles.welcomeCardCompact,
            {
              opacity: welcomeOpacity,
              transform: [{ translateY: welcomeTranslateY }, { scale: welcomeScale }],
            },
          ]}>
          <View
            style={[
              styles.welcomeAvatarCircle,
              isCompactMobile && styles.welcomeAvatarCompact,
            ]}>
            {isAuthenticated ? (
              <Text style={styles.welcomeAvatarText}>{customerInitial}</Text>
            ) : (
              <Ionicons name="water" size={20} color={AQUAPURE_COLORS.primary} />
            )}
          </View>
          <View style={styles.welcomeTextCol}>
            <Text numberOfLines={1} style={styles.welcomeTitle}>
              {isAuthenticated
                ? `Welcome, ${customerDisplayName}!`
                : "Welcome to AquaPure"}
            </Text>
            <Text numberOfLines={1} style={styles.welcomeSubtitle}>
              {isAuthenticated
                ? "Track orders & service updates"
                : "Sign in for orders & warranty"}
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

        {/* Promotional Highlights */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.bannersList}>
          {PROMOTIONAL_BANNERS.map((banner) => (
            <Pressable
              key={banner.id}
              onPress={() => navigateToCategories(banner.targetCategory)}
              style={[styles.bannerCard, { width: bannerCardWidth }]}>
              <View style={styles.bannerAccentStrip} />
              <View style={styles.bannerBadge}>
                <Text style={styles.bannerBadgeText}>{banner.badgeText}</Text>
              </View>
              <Text numberOfLines={1} style={styles.bannerTitle}>
                {banner.title}
              </Text>
              <Text numberOfLines={1} style={styles.bannerSubtitle}>
                {banner.subtitle}
              </Text>
              <View style={styles.bannerCtaRow}>
                <Text style={styles.bannerCtaText}>Shop Now</Text>
                <Ionicons
                  name="arrow-forward"
                  size={14}
                  color={AQUAPURE_COLORS.primary}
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
                style={[styles.categoryTile, { width: categoryTileWidth }]}>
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
          style={[
            styles.serviceShortcutCard,
            !isTablet && styles.serviceShortcutCardMobile,
          ]}>
          <View style={styles.serviceCardTopRow}>
            <View style={styles.serviceIconBox}>
              <Ionicons name="build-outline" size={24} color={AQUAPURE_COLORS.secondary} />
            </View>
            <View style={styles.serviceTextCol}>
              <Text numberOfLines={1} style={styles.serviceTitle}>
                Book Purifier Service
              </Text>
              <Text numberOfLines={1} style={styles.serviceSubtitle}>
                Installation, filter change &amp; repair
              </Text>
            </View>
          </View>
          <View
            style={[
              styles.bookServiceBadge,
              !isTablet && styles.bookServiceBadgeMobile,
            ]}>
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
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.horizontalProductsRow}>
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
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.horizontalProductsRow}>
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
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.horizontalProductsRow}>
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
    gap: AQUAPURE_SPACING.sm,
    marginBottom: AQUAPURE_SPACING.md,
  },
  headerTextCol: {
    flex: 1,
    minWidth: 0,
    marginRight: AQUAPURE_SPACING.xs,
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
    flexShrink: 0,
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
    maxWidth: 132,
    backgroundColor: AQUAPURE_COLORS.primaryLight,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: AQUAPURE_RADIUS.full,
  },
  signedInHeaderPill: {
    backgroundColor: AQUAPURE_COLORS.primary,
  },
  signInPillText: {
    fontSize: 13,
    fontWeight: "600",
    color: AQUAPURE_COLORS.primary,
    flexShrink: 1,
  },
  signedInHeaderPillText: {
    color: AQUAPURE_COLORS.secondary,
    fontWeight: "700",
  },
  searchSection: {
    marginBottom: AQUAPURE_SPACING.lg,
  },
  welcomeCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: AQUAPURE_COLORS.secondary,
    borderRadius: AQUAPURE_RADIUS.lg,
    borderWidth: 1,
    borderColor: AQUAPURE_COLORS.border,
    padding: AQUAPURE_SPACING.md,
    marginBottom: AQUAPURE_SPACING.md,
    gap: AQUAPURE_SPACING.md,
    ...AQUAPURE_SHADOW,
  },
  welcomeCardCompact: {
    padding: AQUAPURE_SPACING.sm + 2,
    gap: AQUAPURE_SPACING.sm,
  },
  welcomeAvatarCircle: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: AQUAPURE_COLORS.primaryLight,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  welcomeAvatarCompact: {
    width: 38,
    height: 38,
    borderRadius: 19,
  },
  welcomeAvatarText: {
    fontSize: 17,
    fontWeight: "800",
    color: AQUAPURE_COLORS.primary,
  },
  welcomeTextCol: {
    flex: 1,
    minWidth: 0,
  },
  welcomeTitle: {
    fontSize: 15,
    fontWeight: "700",
    color: AQUAPURE_COLORS.text,
  },
  welcomeSubtitle: {
    fontSize: 12,
    color: AQUAPURE_COLORS.textMuted,
    marginTop: 2,
  },
  welcomeActionBtn: {
    flexShrink: 0,
    backgroundColor: AQUAPURE_COLORS.primary,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: AQUAPURE_RADIUS.full,
  },
  welcomeActionText: {
    fontSize: 12,
    fontWeight: "700",
    color: AQUAPURE_COLORS.secondary,
  },
  bannersList: {
    paddingBottom: AQUAPURE_SPACING.sm,
    paddingRight: AQUAPURE_SPACING.xs,
    gap: AQUAPURE_SPACING.md,
  },
  bannerCard: {
    width: 288,
    backgroundColor: AQUAPURE_COLORS.secondary,
    borderRadius: AQUAPURE_RADIUS.lg,
    borderWidth: 1,
    borderColor: AQUAPURE_COLORS.border,
    padding: AQUAPURE_SPACING.md + 2,
    overflow: "hidden",
    ...AQUAPURE_SHADOW,
  },
  bannerAccentStrip: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    height: 4,
    backgroundColor: AQUAPURE_COLORS.primary,
  },
  bannerBadge: {
    alignSelf: "flex-start",
    backgroundColor: AQUAPURE_COLORS.primaryLight,
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: AQUAPURE_RADIUS.full,
    marginBottom: AQUAPURE_SPACING.sm,
  },
  bannerBadgeText: {
    color: AQUAPURE_COLORS.primaryDark,
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 0.4,
  },
  bannerTitle: {
    color: AQUAPURE_COLORS.text,
    fontSize: 16,
    fontWeight: "700",
  },
  bannerSubtitle: {
    color: AQUAPURE_COLORS.textMuted,
    fontSize: 12,
    marginTop: 4,
  },
  bannerCtaRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    marginTop: AQUAPURE_SPACING.md,
  },
  bannerCtaText: {
    color: AQUAPURE_COLORS.primary,
    fontSize: 13,
    fontWeight: "700",
  },
  sectionBlock: {
    marginTop: AQUAPURE_SPACING.xl,
  },
  horizontalProductsRow: {
    alignItems: "stretch",
    paddingBottom: 4,
  },
  categoriesScroll: {
    gap: AQUAPURE_SPACING.sm + 2,
    paddingRight: AQUAPURE_SPACING.xs,
  },
  categoryTile: {
    width: 84,
    minHeight: 100,
    backgroundColor: AQUAPURE_COLORS.secondary,
    borderRadius: AQUAPURE_RADIUS.md,
    paddingVertical: AQUAPURE_SPACING.md,
    paddingHorizontal: AQUAPURE_SPACING.xs,
    alignItems: "center",
    justifyContent: "flex-start",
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
    lineHeight: 14,
  },
  serviceShortcutCard: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: AQUAPURE_COLORS.secondary,
    borderRadius: AQUAPURE_RADIUS.lg,
    padding: AQUAPURE_SPACING.md,
    marginTop: AQUAPURE_SPACING.xl,
    borderWidth: 1,
    borderColor: AQUAPURE_COLORS.primaryLight,
    gap: AQUAPURE_SPACING.sm,
    ...AQUAPURE_SHADOW,
  },
  serviceShortcutCardMobile: {
    flexDirection: "column",
    alignItems: "stretch",
  },
  serviceCardTopRow: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
    minWidth: 0,
  },
  serviceIconBox: {
    width: 46,
    height: 46,
    borderRadius: AQUAPURE_RADIUS.md,
    backgroundColor: AQUAPURE_COLORS.accent,
    alignItems: "center",
    justifyContent: "center",
    marginRight: AQUAPURE_SPACING.md,
    flexShrink: 0,
  },
  serviceTextCol: {
    flex: 1,
    minWidth: 0,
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
    flexShrink: 0,
    backgroundColor: AQUAPURE_COLORS.primary,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: AQUAPURE_RADIUS.full,
    alignItems: "center",
    justifyContent: "center",
  },
  bookServiceBadgeMobile: {
    alignSelf: "flex-end",
    marginTop: 2,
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
