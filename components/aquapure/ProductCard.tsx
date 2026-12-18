/**
 * Reusable Product Card Component
 *
 * Displays product image, category tag, stock status, title, price,
 * and an Add to Cart button for both Home horizontal rows and catalog lists.
 */

import { Ionicons } from "@expo/vector-icons";
import React from "react";
import { StyleSheet, Text, View } from "react-native";

import {
  AQUAPURE_COLORS,
  AQUAPURE_RADIUS,
  AQUAPURE_SHADOW,
  AQUAPURE_SPACING,
} from "../../constants/aquapureTheme";
import type { Product } from "../../data/catalogData";
import { ProductImage } from "./ProductImage";
import { AnimatedPressable, useResponsiveLayout } from "./ResponsiveShell";

interface ProductCardProps {
  product: Product;
  onPressProduct: (product: Product) => void;
  onAddToCart: (product: Product) => void;
  variant?: "horizontal" | "list";
}

export function ProductCard({
  product,
  onPressProduct,
  onAddToCart,
  variant = "list",
}: ProductCardProps) {
  const { horizontalCardWidth } = useResponsiveLayout();
  const isAvailable = product.isActive && product.stock > 0;
  const formattedPrice = `₹${product.price.toLocaleString("en-IN")}`;

  if (variant === "horizontal") {
    return (
      <AnimatedPressable
        onPress={() => onPressProduct(product)}
        style={[styles.horizontalCard, { width: horizontalCardWidth }]}>
        <ProductImage
          imageUrl={product.imageUrl}
          localImage={product.localImage}
          productName={product.name}
          category={product.category}
          style={styles.horizontalImage}
          iconSize={34}
        />

        <View style={styles.horizontalBody}>
          <View>
            <Text numberOfLines={1} style={styles.categoryText}>
              {product.category}
            </Text>
            <Text numberOfLines={2} style={[styles.productName, styles.fixedTitleSlot]}>
              {product.name}
            </Text>
            <Text
              numberOfLines={1}
              style={[
                styles.horizontalStockText,
                { color: isAvailable ? AQUAPURE_COLORS.success : AQUAPURE_COLORS.danger },
              ]}>
              {isAvailable ? `In Stock: ${product.stock}` : "Out of Stock"}
            </Text>
          </View>

          <View style={styles.footerRow}>
            <Text numberOfLines={1} style={styles.priceText}>
              {formattedPrice}
            </Text>
            <AnimatedPressable
              disabled={!isAvailable}
              onPress={() => onAddToCart(product)}
              style={[styles.iconAddButton, !isAvailable && styles.disabledButton]}>
              <Ionicons name="cart-outline" size={18} color={AQUAPURE_COLORS.secondary} />
            </AnimatedPressable>
          </View>
        </View>
      </AnimatedPressable>
    );
  }

  return (
    <AnimatedPressable
      onPress={() => onPressProduct(product)}
      style={styles.listCard}>
      <ProductImage
        imageUrl={product.imageUrl}
        localImage={product.localImage}
        productName={product.name}
        category={product.category}
        style={styles.listImage}
        iconSize={32}
        showCategoryBadge={false}
      />

      <View style={styles.listBody}>
        <View>
          <View style={styles.topRow}>
            <Text numberOfLines={1} style={styles.categoryText}>
              {product.category}
            </Text>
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
                numberOfLines={1}
                style={[
                  styles.stockBadgeText,
                  { color: isAvailable ? AQUAPURE_COLORS.success : AQUAPURE_COLORS.danger },
                ]}>
                {isAvailable ? `In Stock (${product.stock})` : "Out of Stock"}
              </Text>
            </View>
          </View>

          <Text numberOfLines={2} style={[styles.productName, styles.fixedListTitleSlot]}>
            {product.name}
          </Text>

          <Text numberOfLines={1} style={styles.descriptionText}>
            {product.description}
          </Text>
        </View>

        <View style={styles.footerRow}>
          <Text numberOfLines={1} style={styles.priceText}>
            {formattedPrice}
          </Text>

          <AnimatedPressable
            disabled={!isAvailable}
            onPress={() => onAddToCart(product)}
            style={[styles.addToCartButton, !isAvailable && styles.disabledButton]}>
            <Ionicons name="add" size={16} color={AQUAPURE_COLORS.secondary} />
            <Text style={styles.addToCartLabel}>Add</Text>
          </AnimatedPressable>
        </View>
      </View>
    </AnimatedPressable>
  );
}

const styles = StyleSheet.create({
  pressed: {
    opacity: 0.9,
  },
  horizontalCard: {
    width: 172,
    height: 266,
    backgroundColor: AQUAPURE_COLORS.cardBackground,
    borderRadius: AQUAPURE_RADIUS.lg,
    padding: AQUAPURE_SPACING.md,
    marginRight: AQUAPURE_SPACING.md,
    borderWidth: 1,
    borderColor: AQUAPURE_COLORS.border,
    overflow: "hidden",
    ...AQUAPURE_SHADOW,
  },
  horizontalImage: {
    width: "100%",
    height: 112,
    marginBottom: AQUAPURE_SPACING.sm,
  },
  horizontalBody: {
    flex: 1,
    minWidth: 0,
    justifyContent: "space-between",
  },
  listCard: {
    flexDirection: "row",
    alignItems: "center",
    height: 148,
    backgroundColor: AQUAPURE_COLORS.cardBackground,
    borderRadius: AQUAPURE_RADIUS.lg,
    padding: AQUAPURE_SPACING.md,
    marginBottom: AQUAPURE_SPACING.md,
    borderWidth: 1,
    borderColor: AQUAPURE_COLORS.border,
    overflow: "hidden",
    ...AQUAPURE_SHADOW,
  },
  listImage: {
    width: 96,
    height: 118,
    marginRight: AQUAPURE_SPACING.md,
    flexShrink: 0,
  },
  listBody: {
    flex: 1,
    height: 120,
    minWidth: 0,
    justifyContent: "space-between",
  },
  topRow: {
    flexDirection: "row",
    flexWrap: "nowrap",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 6,
    height: 20,
    marginBottom: 4,
  },
  categoryText: {
    fontSize: 10,
    fontWeight: "700",
    color: AQUAPURE_COLORS.accent,
    textTransform: "uppercase",
    flexShrink: 1,
    height: 15,
    lineHeight: 15,
  },
  stockBadge: {
    flexShrink: 0,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: AQUAPURE_RADIUS.full,
  },
  stockBadgeText: {
    fontSize: 10,
    fontWeight: "600",
  },
  productName: {
    fontSize: 14,
    fontWeight: "700",
    color: AQUAPURE_COLORS.text,
    lineHeight: 19,
  },
  fixedTitleSlot: {
    height: 38,
    marginTop: 2,
  },
  fixedListTitleSlot: {
    height: 38,
  },
  horizontalStockText: {
    fontSize: 11,
    fontWeight: "600",
    height: 15,
    lineHeight: 15,
    marginTop: 3,
  },
  descriptionText: {
    fontSize: 12,
    color: AQUAPURE_COLORS.textMuted,
    marginTop: 3,
    height: 17,
    lineHeight: 17,
  },
  footerRow: {
    flexDirection: "row",
    flexWrap: "nowrap",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
    height: 36,
    marginTop: 6,
  },
  priceText: {
    flexShrink: 1,
    fontSize: 16,
    fontWeight: "700",
    color: AQUAPURE_COLORS.primary,
  },
  iconAddButton: {
    flexShrink: 0,
    width: 34,
    height: 34,
    borderRadius: AQUAPURE_RADIUS.full,
    backgroundColor: AQUAPURE_COLORS.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  addToCartButton: {
    flexShrink: 0,
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: AQUAPURE_COLORS.primary,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: AQUAPURE_RADIUS.full,
  },
  addToCartLabel: {
    color: AQUAPURE_COLORS.secondary,
    fontSize: 12,
    fontWeight: "600",
  },
  disabledButton: {
    backgroundColor: AQUAPURE_COLORS.textLight,
  },
});
