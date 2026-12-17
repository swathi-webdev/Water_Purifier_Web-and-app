/**
 * Product Image Component
 *
 * Renders the selected product's image across Home, Categories, Cart, and Product Details.
 * 1. If a valid HTTP/HTTPS imageUrl is present, loads the remote image with an ActivityIndicator.
 * 2. If imageUrl is empty, invalid, or fails to load (onError), automatically falls back
 *    to the product's verified local studio image (never showing a generic placeholder for all items).
 */

import { Ionicons } from "@expo/vector-icons";
import React, { useState } from "react";
import {
  ActivityIndicator,
  Image,
  type ImageSourcePropType,
  StyleSheet,
  Text,
  View,
  type ViewStyle,
} from "react-native";

import { AQUAPURE_COLORS, AQUAPURE_RADIUS } from "../../constants/aquapureTheme";
import { resolveProductImage } from "../../constants/productImages";
import { PRODUCT_CATEGORIES, type ProductCategoryName } from "../../data/catalogData";

interface ProductImageProps {
  imageUrl?: string;
  localImage?: ImageSourcePropType;
  productName?: string;
  category: ProductCategoryName;
  style?: ViewStyle;
  iconSize?: number;
  showCategoryBadge?: boolean;
}

function isValidHttpUrl(url?: string): url is string {
  if (!url) return false;
  const trimmedUrl = url.trim();
  return trimmedUrl.startsWith("https://") || trimmedUrl.startsWith("http://");
}

export function ProductImage({
  imageUrl,
  localImage,
  productName = "",
  category,
  style,
  iconSize = 38,
  showCategoryBadge = true,
}: ProductImageProps) {
  const [isRemoteLoading, setIsRemoteLoading] = useState(false);
  const [failedRemoteUrl, setFailedRemoteUrl] = useState<string | null>(null);
  const [isFallbackLoading, setIsFallbackLoading] = useState(false);
  const [failedFallbackKey, setFailedFallbackKey] = useState<string | null>(null);

  const hasValidRemoteUrl = isValidHttpUrl(imageUrl);
  const hasRemoteFailed = Boolean(imageUrl && failedRemoteUrl === imageUrl);
  const shouldRenderRemoteImage = hasValidRemoteUrl && !hasRemoteFailed;

  const fallbackKey = `${category}::${productName}`;
  const hasFallbackFailed = failedFallbackKey === fallbackKey;

  // Always resolve a product-specific local studio image as fallback.
  const fallbackImageSource = localImage ?? resolveProductImage(productName, category);

  const categoryInfo = PRODUCT_CATEGORIES.find((item) => item.name === category);
  const fallbackIconName = (categoryInfo?.iconName ??
    "water-outline") as keyof typeof Ionicons.glyphMap;
  const fallbackTintColor = categoryInfo?.tintColor ?? AQUAPURE_COLORS.primary;

  return (
    <View style={[styles.container, style]}>
      {shouldRenderRemoteImage ? (
        <>
          <Image
            key={imageUrl}
            source={{ uri: imageUrl }}
            style={styles.image}
            resizeMode="contain"
            onLoadStart={() => setIsRemoteLoading(true)}
            onLoadEnd={() => setIsRemoteLoading(false)}
            onError={() => {
              setIsRemoteLoading(false);
              setFailedRemoteUrl(imageUrl ?? null);
            }}
          />
          {isRemoteLoading ? (
            <View style={styles.loadingOverlay}>
              <ActivityIndicator size="small" color={AQUAPURE_COLORS.primary} />
            </View>
          ) : null}
        </>
      ) : !hasFallbackFailed ? (
        <>
          <Image
            key={fallbackKey}
            source={fallbackImageSource}
            style={styles.image}
            resizeMode="contain"
            onLoadStart={() => setIsFallbackLoading(true)}
            onLoadEnd={() => setIsFallbackLoading(false)}
            onError={() => {
              setIsFallbackLoading(false);
              setFailedFallbackKey(fallbackKey);
            }}
          />
          {isFallbackLoading ? (
            <View style={styles.loadingOverlay}>
              <ActivityIndicator size="small" color={AQUAPURE_COLORS.primary} />
            </View>
          ) : null}
        </>
      ) : (
        <View style={[styles.iconFallbackBox, { backgroundColor: `${fallbackTintColor}12` }]}>
          <View style={[styles.iconWrapper, { backgroundColor: `${fallbackTintColor}20` }]}>
            <Ionicons name={fallbackIconName} size={iconSize} color={fallbackTintColor} />
          </View>
          {showCategoryBadge ? (
            <Text numberOfLines={1} style={[styles.fallbackLabel, { color: fallbackTintColor }]}>
              {categoryInfo?.shortLabel ?? category}
            </Text>
          ) : null}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    overflow: "hidden",
    borderRadius: AQUAPURE_RADIUS.md,
    backgroundColor: AQUAPURE_COLORS.secondary,
    borderWidth: 1,
    borderColor: AQUAPURE_COLORS.border,
    padding: 6,
  },
  image: {
    width: "100%",
    height: "100%",
  },
  loadingOverlay: {
    ...StyleSheet.absoluteFill,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255, 255, 255, 0.78)",
  },
  iconFallbackBox: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 10,
    borderRadius: AQUAPURE_RADIUS.sm,
  },
  iconWrapper: {
    width: 60,
    height: 60,
    borderRadius: 30,
    alignItems: "center",
    justifyContent: "center",
  },
  fallbackLabel: {
    marginTop: 8,
    fontSize: 11,
    fontWeight: "600",
    letterSpacing: 0.2,
  },
});
