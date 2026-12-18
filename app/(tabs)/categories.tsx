/**
 * Categories & Full Product Listing Screen (Connected to Firestore)
 *
 * Fetches active products dynamically from Firestore `products` collection
 * and provides search, category filtering, price sorting, pull-to-refresh,
 * and loading/empty/error states.
 */

import { useLocalSearchParams, useRouter } from "expo-router";
import React, { useMemo, useState } from "react";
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
  CategoryChips,
  type CategoryFilterValue,
} from "../../components/aquapure/CategoryChips";
import { ProductCard } from "../../components/aquapure/ProductCard";
import {
  AnimatedFadeIn,
  AppPopupModal,
  useResponsiveLayout,
} from "../../components/aquapure/ResponsiveShell";
import { SearchBar } from "../../components/aquapure/SearchBar";
import { EmptyState } from "../../components/aquapure/SectionAndEmpty";
import {
  AQUAPURE_COLORS,
  AQUAPURE_RADIUS,
  AQUAPURE_SPACING,
} from "../../constants/aquapureTheme";
import { useAuth } from "../../context/AuthContext";
import { useCart } from "../../context/CartContext";
import { useProducts } from "../../context/ProductsContext";
import type { Product } from "../../data/catalogData";
import { getFriendlyFirebaseErrorMessage } from "../../services/firebaseErrorHelper";

type PriceSortOption = "default" | "price_asc" | "price_desc";

export default function CategoriesScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const routeParams = useLocalSearchParams<{ category?: string; search?: string }>();
  const { isAuthenticated, userProfile } = useAuth();
  const { addProductToCart } = useCart();
  const { isTablet, mobileHorizontalPadding, containerStyle, gridColumns } =
    useResponsiveLayout();
  const isAdminUser = isAuthenticated && userProfile?.role === "admin";
  const {
    productList,
    isLoadingProducts,
    isSeedingProducts,
    productsErrorTitle,
    productsErrorCategory,
    productsErrorMessage,
    refreshProducts,
    seedCatalogToFirestore,
  } = useProducts();

  const [selectedCategory, setSelectedCategory] = useState<CategoryFilterValue>("All");
  const [searchQuery, setSearchQuery] = useState("");
  const [priceSortOption, setPriceSortOption] = useState<PriceSortOption>("default");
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

  const activeCategory: CategoryFilterValue = routeParams.category
    ? (routeParams.category as CategoryFilterValue)
    : selectedCategory;
  const activeSearchQuery =
    typeof routeParams.search === "string" ? routeParams.search : searchQuery;

  function handleSelectCategory(category: CategoryFilterValue) {
    if (routeParams.category) {
      router.setParams({ category: undefined });
    }
    setSelectedCategory(category);
  }

  function handleChangeSearchText(text: string) {
    if (typeof routeParams.search === "string") {
      router.setParams({ search: undefined });
    }
    setSearchQuery(text);
  }

  const filteredProducts = useMemo(() => {
    const normalizedQuery = activeSearchQuery.trim().toLowerCase();

    const matchingProducts = productList.filter((product) => {
      if (!product.isActive) return false;

      const matchesCategory =
        activeCategory === "All" || product.category === activeCategory;

      const matchesSearch =
        normalizedQuery.length === 0 ||
        product.name.toLowerCase().includes(normalizedQuery) ||
        product.category.toLowerCase().includes(normalizedQuery) ||
        product.description.toLowerCase().includes(normalizedQuery);

      return matchesCategory && matchesSearch;
    });

    if (priceSortOption === "price_asc") {
      return [...matchingProducts].sort((first, second) => first.price - second.price);
    }

    if (priceSortOption === "price_desc") {
      return [...matchingProducts].sort((first, second) => second.price - first.price);
    }

    return matchingProducts;
  }, [productList, activeCategory, activeSearchQuery, priceSortOption]);

  function openProductDetails(product: Product) {
    router.push({
      pathname: "/product/[id]",
      params: { id: product.id },
    });
  }

  function handleAddToCart(product: Product) {
    const added = addProductToCart(product, 1);
    if (added) {
      setPopupState({
        visible: true,
        title: "Added to Cart",
        message: `${product.name} added to your shopping cart.`,
        variant: "success",
      });
    }
  }

  function resetAllFilters() {
    router.setParams({ category: undefined, search: undefined });
    setSelectedCategory("All");
    setSearchQuery("");
    setPriceSortOption("default");
  }

  async function handleSeedCatalog() {
    if (!isAdminUser) {
      setPopupState({
        visible: true,
        title: "Admin Access Required",
        message:
          "Only admin accounts can upload products to Firestore. Sign in with an admin account or add products in Firebase Console.",
        variant: "error",
      });
      return;
    }

    try {
      const uploadedCount = await seedCatalogToFirestore();
      setPopupState({
        visible: true,
        title: "Catalog Uploaded",
        message: `${uploadedCount} AquaPure products were added to your Firestore products collection.`,
        variant: "success",
      });
    } catch (error) {
      setPopupState({
        visible: true,
        title: "Upload Failed",
        message: getFriendlyFirebaseErrorMessage(error),
        variant: "error",
      });
    }
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={["top"]}>
      <View
        style={[
          styles.topControls,
          containerStyle,
          !isTablet && { paddingHorizontal: mobileHorizontalPadding },
        ]}>
        <Text style={styles.screenTitle}>AquaPure Catalog</Text>

        <SearchBar
          value={activeSearchQuery}
          onChangeText={handleChangeSearchText}
          placeholder="Search purifiers, membranes, spares..."
        />

        <View style={styles.chipsWrap}>
          <CategoryChips
            selectedCategory={activeCategory}
            onSelectCategory={handleSelectCategory}
          />
        </View>

        <View style={styles.sortRow}>
          <Text style={styles.countText}>
            {filteredProducts.length} product{filteredProducts.length === 1 ? "" : "s"}
          </Text>

          <View style={styles.sortPills}>
            <Pressable
              onPress={() => setPriceSortOption("default")}
              style={[
                styles.sortPill,
                priceSortOption === "default" && styles.sortPillSelected,
              ]}>
              <Text
                style={[
                  styles.sortPillText,
                  priceSortOption === "default" && styles.sortPillTextSelected,
                ]}>
                Default
              </Text>
            </Pressable>

            <Pressable
              onPress={() => setPriceSortOption("price_asc")}
              style={[
                styles.sortPill,
                priceSortOption === "price_asc" && styles.sortPillSelected,
              ]}>
              <Text
                style={[
                  styles.sortPillText,
                  priceSortOption === "price_asc" && styles.sortPillTextSelected,
                ]}>
                Price ↑
              </Text>
            </Pressable>

            <Pressable
              onPress={() => setPriceSortOption("price_desc")}
              style={[
                styles.sortPill,
                priceSortOption === "price_desc" && styles.sortPillSelected,
              ]}>
              <Text
                style={[
                  styles.sortPillText,
                  priceSortOption === "price_desc" && styles.sortPillTextSelected,
                ]}>
                Price ↓
              </Text>
            </Pressable>
          </View>
        </View>
      </View>

      {isLoadingProducts && productList.length === 0 ? (
        <View style={styles.loadingCenter}>
          <ActivityIndicator size="large" color={AQUAPURE_COLORS.primary} />
          <Text style={styles.loadingText}>Fetching products from Firestore...</Text>
        </View>
      ) : productsErrorMessage ? (
        <View style={styles.emptyWrap}>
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
            title={productsErrorTitle ?? "Could Not Load Products"}
            message={productsErrorMessage}
            buttonLabel="Retry"
            onPressButton={refreshProducts}
          />
        </View>
      ) : (
        <FlatList
          key={`catalog-grid-${gridColumns}`}
          data={filteredProducts}
          numColumns={gridColumns}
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
          columnWrapperStyle={
            gridColumns > 1 ? { gap: AQUAPURE_SPACING.md } : undefined
          }
          showsVerticalScrollIndicator={false}
          renderItem={({ item, index }) => (
            <AnimatedFadeIn
              delay={Math.min(index, 8) * 35}
              style={gridColumns > 1 ? { flex: 1 } : undefined}>
              <ProductCard
                product={item}
                variant="list"
                onPressProduct={openProductDetails}
                onAddToCart={handleAddToCart}
              />
            </AnimatedFadeIn>
          )}
          ListFooterComponent={
            isAdminUser && productList.length > 0 && productList.length < 10 ? (
              <View style={styles.seedCatalogCard}>
                <Text style={styles.seedCatalogTitle}>
                  Add Full AquaPure Catalog ({productList.length} in Firestore)
                </Text>
                <Text style={styles.seedCatalogSubtitle}>
                  Keep your existing product and add all 54 AquaPure RO, UV, RO+UV,
                  Dispenser, Mini USB Bottle Pump, Membrane & Filter items to Firestore.
                </Text>
                <Pressable
                  disabled={isSeedingProducts}
                  onPress={handleSeedCatalog}
                  style={styles.seedCatalogBtn}>
                  <Text style={styles.seedCatalogBtnText}>
                    {isSeedingProducts
                      ? "Uploading 54 Products..."
                      : "Add 54 AquaPure Products to Firestore"}
                  </Text>
                </Pressable>
              </View>
            ) : undefined
          }
          ListEmptyComponent={
            productList.length === 0 ? (
              <View>
                <EmptyState
                  iconName="cube-outline"
                  title="No Products Found in Firestore"
                  message={
                    isAdminUser
                      ? "Your Firestore products collection has no active products yet. Upload the 54 AquaPure starter products or refresh."
                      : "No active products are available in the catalog right now. Please check back soon or refresh."
                  }
                  buttonLabel={
                    isAdminUser
                      ? isSeedingProducts
                        ? "Uploading..."
                        : "Upload 54 Sample Products"
                      : "Refresh from Firestore"
                  }
                  onPressButton={
                    isAdminUser
                      ? isSeedingProducts
                        ? undefined
                        : handleSeedCatalog
                      : refreshProducts
                  }
                />
                {isAdminUser ? (
                  <Pressable onPress={refreshProducts} style={styles.secondaryRefreshBtn}>
                    <Text style={styles.secondaryRefreshText}>Refresh from Firestore</Text>
                  </Pressable>
                ) : null}
              </View>
            ) : (
              <EmptyState
                iconName="search-outline"
                title="No Matching Products"
                message="Try adjusting your category filter or search keywords."
                buttonLabel="Reset Filters"
                onPressButton={resetAllFilters}
              />
            )
          }
        />
      )}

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
  topControls: {
    paddingHorizontal: AQUAPURE_SPACING.lg,
    paddingTop: AQUAPURE_SPACING.md,
    paddingBottom: AQUAPURE_SPACING.sm,
    backgroundColor: AQUAPURE_COLORS.background,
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
  sortRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    alignItems: "center",
    gap: AQUAPURE_SPACING.sm,
    marginTop: AQUAPURE_SPACING.sm,
  },
  countText: {
    fontSize: 12,
    fontWeight: "600",
    color: AQUAPURE_COLORS.textMuted,
  },
  sortPills: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
  },
  sortPill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: AQUAPURE_RADIUS.full,
    backgroundColor: AQUAPURE_COLORS.secondary,
    borderWidth: 1,
    borderColor: AQUAPURE_COLORS.border,
  },
  sortPillSelected: {
    backgroundColor: AQUAPURE_COLORS.primaryLight,
    borderColor: AQUAPURE_COLORS.primary,
  },
  sortPillText: {
    fontSize: 11,
    fontWeight: "600",
    color: AQUAPURE_COLORS.textMuted,
  },
  sortPillTextSelected: {
    color: AQUAPURE_COLORS.primary,
  },
  loadingCenter: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: AQUAPURE_SPACING.xl,
  },
  loadingText: {
    marginTop: AQUAPURE_SPACING.md,
    fontSize: 13,
    color: AQUAPURE_COLORS.textMuted,
  },
  emptyWrap: {
    padding: AQUAPURE_SPACING.lg,
  },
  listContent: {
    paddingHorizontal: AQUAPURE_SPACING.lg,
    paddingBottom: AQUAPURE_SPACING.xxl,
  },
  secondaryRefreshBtn: {
    marginTop: AQUAPURE_SPACING.md,
    alignItems: "center",
    paddingVertical: 10,
  },
  secondaryRefreshText: {
    fontSize: 13,
    fontWeight: "600",
    color: AQUAPURE_COLORS.primary,
  },
  seedCatalogCard: {
    marginTop: AQUAPURE_SPACING.md,
    backgroundColor: AQUAPURE_COLORS.primaryLight,
    borderRadius: AQUAPURE_RADIUS.lg,
    padding: AQUAPURE_SPACING.lg,
    borderWidth: 1,
    borderColor: AQUAPURE_COLORS.accent,
  },
  seedCatalogTitle: {
    fontSize: 14,
    fontWeight: "700",
    color: AQUAPURE_COLORS.primaryDark,
  },
  seedCatalogSubtitle: {
    fontSize: 12,
    color: AQUAPURE_COLORS.text,
    marginTop: 4,
    lineHeight: 17,
  },
  seedCatalogBtn: {
    marginTop: AQUAPURE_SPACING.md,
    backgroundColor: AQUAPURE_COLORS.primary,
    borderRadius: AQUAPURE_RADIUS.md,
    paddingVertical: 11,
    alignItems: "center",
  },
  seedCatalogBtnText: {
    color: AQUAPURE_COLORS.secondary,
    fontSize: 13,
    fontWeight: "700",
  },
});
