/**
 * Product Details Screen (Connected to Firestore Products)
 *
 * Displays full details for a selected Firestore product including image,
 * stock availability, warranty, specifications, Add to Cart, and Buy Now.
 */

import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import {
  SafeAreaView,
  useSafeAreaInsets,
} from "react-native-safe-area-context";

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
import { useProducts } from "../../context/ProductsContext";
import type { Product } from "../../data/catalogData";
import { getFriendlyFirebaseErrorMessage } from "../../services/firebaseErrorHelper";
import { fetchProductByIdFromFirestore } from "../../services/productService";

export default function ProductDetailsScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { addProductToCart } = useCart();
  const { productList } = useProducts();
  const safeAreaInsets = useSafeAreaInsets();
  const { isTablet, isCompactMobile, mobileHorizontalPadding, narrowContainerStyle } =
    useResponsiveLayout();

  const cachedProduct = productList.find((item) => item.id === id) ?? null;

  const [fetchedProduct, setFetchedProduct] = useState<Product | null>(null);
  const [isLoadingDetails, setIsLoadingDetails] = useState(!cachedProduct && Boolean(id));
  const [detailsErrorMessage, setDetailsErrorMessage] = useState<string | null>(null);
  const [selectedQuantity, setSelectedQuantity] = useState(1);
  const [popupState, setPopupState] = useState<{
    visible: boolean;
    title: string;
    message: string;
    variant: "success" | "info";
  }>({
    visible: false,
    title: "",
    message: "",
    variant: "success",
  });

  useEffect(() => {
    if (cachedProduct || !id) {
      return;
    }

    let isMounted = true;
    async function loadSingleProduct() {
      setIsLoadingDetails(true);
      setDetailsErrorMessage(null);
      try {
        const result = await fetchProductByIdFromFirestore(id);
        if (isMounted) {
          setFetchedProduct(result);
        }
      } catch (error) {
        if (isMounted) {
          setDetailsErrorMessage(getFriendlyFirebaseErrorMessage(error));
        }
      } finally {
        if (isMounted) {
          setIsLoadingDetails(false);
        }
      }
    }

    loadSingleProduct();
    return () => {
      isMounted = false;
    };
  }, [cachedProduct, id]);

  const product = cachedProduct ?? fetchedProduct;

  if (isLoadingDetails) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color={AQUAPURE_COLORS.primary} />
        <Text style={styles.loadingText}>Loading product details...</Text>
      </View>
    );
  }

  if (detailsErrorMessage) {
    return (
      <View style={styles.centerContainer}>
        <EmptyState
          iconName="cloud-offline-outline"
          title="Unable to Load Product"
          message={detailsErrorMessage}
          buttonLabel="Back to Catalog"
          onPressButton={() => router.replace("/(tabs)/categories")}
        />
      </View>
    );
  }

  if (!product) {
    return (
      <View style={styles.centerContainer}>
        <EmptyState
          iconName="alert-circle-outline"
          title="Product Not Found"
          message="This product could not be located in Firestore."
          buttonLabel="Back to Catalog"
          onPressButton={() => router.replace("/(tabs)/categories")}
        />
      </View>
    );
  }

  const isAvailable = product.isActive && product.stock > 0;

  function decreaseQuantity() {
    setSelectedQuantity((prev) => (prev > 1 ? prev - 1 : 1));
  }

  function increaseQuantity() {
    if (!product) return;
    if (selectedQuantity >= product.stock) {
      setPopupState({
        visible: true,
        title: "Stock Limit",
        message: `Only ${product.stock} unit(s) available.`,
        variant: "info",
      });
      return;
    }
    setSelectedQuantity((prev) => prev + 1);
  }

  function handleAddToCart() {
    if (!product) return;
    const added = addProductToCart(product, selectedQuantity);
    if (added) {
      setPopupState({
        visible: true,
        title: "Added to Cart",
        message: `${selectedQuantity} x ${product.name} added to your cart.`,
        variant: "success",
      });
    }
  }

  function handleBuyNow() {
    if (!product) return;
    const added = addProductToCart(product, selectedQuantity);
    if (added) {
      router.push("/checkout");
    }
  }

  return (
    <View style={styles.screen}>
      <ScrollView
        style={styles.scrollView}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.scrollContent,
          narrowContainerStyle,
          !isTablet && { paddingHorizontal: mobileHorizontalPadding },
        ]}>
        <AnimatedFadeIn>
        <ProductImage
          key={product.id}
          imageUrl={product.imageUrl}
          localImage={product.localImage}
          productName={product.name}
          category={product.category}
          style={
            isCompactMobile
              ? { ...styles.heroImage, ...styles.heroImageCompact }
              : styles.heroImage
          }
          iconSize={64}
        />

        <View style={styles.detailsCard}>
          <View style={styles.badgeRow}>
            <View style={styles.categoryBadge}>
              <Text style={styles.categoryBadgeText}>{product.category}</Text>
            </View>

            <View
              style={[
                styles.stockBadge,
                {
                  backgroundColor: isAvailable
                    ? AQUAPURE_COLORS.successBackground
                    : AQUAPURE_COLORS.dangerBackground,
                },
              ]}>
              <Text
                style={[
                  styles.stockText,
                  { color: isAvailable ? AQUAPURE_COLORS.success : AQUAPURE_COLORS.danger },
                ]}>
                {isAvailable ? `In Stock (${product.stock})` : "Out of Stock"}
              </Text>
            </View>
          </View>

          <Text style={styles.productName}>{product.name}</Text>
          <Text style={styles.priceText}>
            ₹{product.price.toLocaleString("en-IN")}
          </Text>

          <View style={styles.warrantyRow}>
            <Ionicons
              name="shield-checkmark-outline"
              size={16}
              color={AQUAPURE_COLORS.primary}
            />
            <Text style={styles.warrantyText}>{product.warranty}</Text>
          </View>

          <Text style={styles.sectionHeading}>Description</Text>
          <Text style={styles.descriptionText}>{product.description}</Text>

          {product.specifications.length > 0 ? (
            <>
              <Text style={styles.sectionHeading}>Key Specifications</Text>
              {product.specifications.map((specLine) => (
                <View key={specLine} style={styles.specRow}>
                  <Ionicons
                    name="checkmark-circle"
                    size={16}
                    color={AQUAPURE_COLORS.accent}
                  />
                  <Text style={styles.specText}>{specLine}</Text>
                </View>
              ))}
            </>
          ) : null}

          <View style={styles.quantityRow}>
            <Text style={styles.quantityLabel}>Quantity</Text>
            <View style={styles.quantityBox}>
              <Pressable onPress={decreaseQuantity} style={styles.qtyBtn}>
                <Ionicons name="remove" size={18} color={AQUAPURE_COLORS.text} />
              </Pressable>
              <Text style={styles.qtyValue}>{selectedQuantity}</Text>
              <Pressable onPress={increaseQuantity} style={styles.qtyBtn}>
                <Ionicons name="add" size={18} color={AQUAPURE_COLORS.text} />
              </Pressable>
            </View>
          </View>
        </View>
        </AnimatedFadeIn>
      </ScrollView>

      {/* Non-overlapping bottom bar anchored safely above Android system buttons */}
      <SafeAreaView
        edges={["bottom"]}
        style={[
          styles.bottomBarSafeWrap,
          { paddingBottom: Math.max(safeAreaInsets.bottom, 10) },
        ]}>
        <View
          style={[
            styles.bottomBar,
            narrowContainerStyle,
            !isTablet && { paddingHorizontal: mobileHorizontalPadding },
          ]}>
          <View style={styles.bottomActionCol}>
            <AnimatedButton
              title="Add to Cart"
              variant="secondary"
              disabled={!isAvailable}
              onPress={handleAddToCart}
            />
          </View>

          <View style={styles.bottomActionCol}>
            <AnimatedButton
              title="Buy Now"
              variant="primary"
              disabled={!isAvailable}
              onPress={handleBuyNow}
            />
          </View>
        </View>
      </SafeAreaView>

      <AppPopupModal
        visible={popupState.visible}
        title={popupState.title}
        message={popupState.message}
        variant={popupState.variant}
        onClose={() => setPopupState((prev) => ({ ...prev, visible: false }))}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: AQUAPURE_COLORS.background,
  },
  centerContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: AQUAPURE_SPACING.xl,
  },
  loadingText: {
    marginTop: AQUAPURE_SPACING.md,
    fontSize: 13,
    color: AQUAPURE_COLORS.textMuted,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: AQUAPURE_SPACING.lg,
    paddingBottom: AQUAPURE_SPACING.xl,
  },
  heroImage: {
    width: "100%",
    height: 240,
    marginBottom: AQUAPURE_SPACING.lg,
  },
  heroImageCompact: {
    height: 196,
    marginBottom: AQUAPURE_SPACING.md,
  },
  detailsCard: {
    backgroundColor: AQUAPURE_COLORS.secondary,
    borderRadius: AQUAPURE_RADIUS.lg,
    padding: AQUAPURE_SPACING.lg,
    borderWidth: 1,
    borderColor: AQUAPURE_COLORS.border,
    ...AQUAPURE_SHADOW,
  },
  badgeRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
    marginBottom: AQUAPURE_SPACING.sm,
  },
  categoryBadge: {
    flexShrink: 1,
    backgroundColor: AQUAPURE_COLORS.primaryLight,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: AQUAPURE_RADIUS.full,
  },
  categoryBadgeText: {
    fontSize: 11,
    fontWeight: "700",
    color: AQUAPURE_COLORS.primary,
  },
  stockBadge: {
    flexShrink: 0,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: AQUAPURE_RADIUS.full,
  },
  stockText: {
    fontSize: 11,
    fontWeight: "700",
  },
  productName: {
    fontSize: 20,
    fontWeight: "700",
    color: AQUAPURE_COLORS.text,
    lineHeight: 26,
  },
  priceText: {
    fontSize: 22,
    fontWeight: "800",
    color: AQUAPURE_COLORS.primary,
    marginTop: 6,
  },
  warrantyRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: AQUAPURE_SPACING.sm,
    paddingBottom: AQUAPURE_SPACING.md,
    borderBottomWidth: 1,
    borderBottomColor: AQUAPURE_COLORS.border,
  },
  warrantyText: {
    fontSize: 12,
    fontWeight: "600",
    color: AQUAPURE_COLORS.textMuted,
  },
  sectionHeading: {
    fontSize: 15,
    fontWeight: "700",
    color: AQUAPURE_COLORS.text,
    marginTop: AQUAPURE_SPACING.lg,
    marginBottom: 6,
  },
  descriptionText: {
    fontSize: 13,
    color: AQUAPURE_COLORS.textMuted,
    lineHeight: 20,
  },
  specRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginTop: 6,
  },
  specText: {
    fontSize: 13,
    color: AQUAPURE_COLORS.text,
    flex: 1,
  },
  quantityRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: AQUAPURE_SPACING.xl,
    paddingTop: AQUAPURE_SPACING.md,
    borderTopWidth: 1,
    borderTopColor: AQUAPURE_COLORS.border,
  },
  quantityLabel: {
    fontSize: 15,
    fontWeight: "700",
    color: AQUAPURE_COLORS.text,
  },
  quantityBox: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: AQUAPURE_COLORS.background,
    borderWidth: 1,
    borderColor: AQUAPURE_COLORS.border,
    borderRadius: AQUAPURE_RADIUS.md,
  },
  qtyBtn: {
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  qtyValue: {
    paddingHorizontal: 10,
    fontSize: 15,
    fontWeight: "700",
    color: AQUAPURE_COLORS.text,
  },
  bottomBarSafeWrap: {
    backgroundColor: AQUAPURE_COLORS.secondary,
    borderTopWidth: 1,
    borderTopColor: AQUAPURE_COLORS.border,
    elevation: 10,
    shadowColor: "#0F172A",
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
  },
  bottomBar: {
    flexDirection: "row",
    gap: AQUAPURE_SPACING.md,
    paddingHorizontal: AQUAPURE_SPACING.lg,
    paddingTop: AQUAPURE_SPACING.md,
  },
  bottomActionCol: {
    flex: 1,
    minWidth: 0,
  },
  outlineBtn: {
    flex: 1,
    minHeight: 48,
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderRadius: AQUAPURE_RADIUS.md,
    borderWidth: 1.5,
    borderColor: AQUAPURE_COLORS.primary,
    backgroundColor: AQUAPURE_COLORS.secondary,
    alignItems: "center",
    justifyContent: "center",
  },
  outlineBtnText: {
    color: AQUAPURE_COLORS.primary,
    fontSize: 15,
    fontWeight: "700",
    textAlign: "center",
  },
  primaryBtn: {
    flex: 1,
    minHeight: 48,
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderRadius: AQUAPURE_RADIUS.md,
    backgroundColor: AQUAPURE_COLORS.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  primaryBtnText: {
    color: AQUAPURE_COLORS.secondary,
    fontSize: 15,
    fontWeight: "700",
    textAlign: "center",
  },
  buttonPressed: {
    opacity: 0.85,
  },
  disabledOutline: {
    borderColor: AQUAPURE_COLORS.textLight,
    backgroundColor: AQUAPURE_COLORS.background,
  },
  disabledOutlineText: {
    color: AQUAPURE_COLORS.textMuted,
  },
  disabledPrimary: {
    backgroundColor: AQUAPURE_COLORS.textLight,
  },
});
