/**
 * Local Product Image Registry
 *
 * Maps AquaPure product categories and specific product models (RO, UV, RO + UV,
 * UnderSink, Commercial RO, Gravity UF, Water Dispensers, Mini USB Rechargeable
 * Bottle Pump, Water Pumps, RO Membranes, Filter Cartridges, and Spare Parts)
 * to verified bundled studio product images.
 *
 * These local images are stored in assets/images/products/ and work offline
 * in Expo Go. They also act as automatic fallback images whenever a Firestore
 * product's remote imageUrl is empty, invalid, or fails to load.
 */

import type { ImageSourcePropType } from "react-native";

import type { ProductCategoryName } from "../data/catalogData";

export const PRODUCT_STUDIO_IMAGES = {
  roPurifier: require("../assets/images/products/ro-purifier.jpg"),
  roUvPurifier: require("../assets/images/products/ro-uv-purifier.jpg"),
  underSinkRo: require("../assets/images/products/undersink-ro.jpg"),
  commercialRo: require("../assets/images/products/commercial-ro.jpg"),
  uvPurifier: require("../assets/images/products/uv-purifier.jpg"),
  onlineUv: require("../assets/images/products/online-uv.jpg"),
  gravityPurifier: require("../assets/images/products/gravity-purifier.jpg"),
  waterDispenser: require("../assets/images/products/water-dispenser.jpg"),
  bottomLoadDispenser: require("../assets/images/products/bottom-load-dispenser.jpg"),
  usbBottlePump: require("../assets/images/products/usb-bottle-pump.png"),
  waterPump: require("../assets/images/products/water-pump.jpg"),
  roMembrane: require("../assets/images/products/ro-membrane.jpg"),
  filterCartridge: require("../assets/images/products/filter-cartridge.jpg"),
  spareParts: require("../assets/images/products/spare-parts.jpg"),
} as const;

export type ProductImageKey = keyof typeof PRODUCT_STUDIO_IMAGES;

export const CATEGORY_PRODUCT_IMAGES: Record<ProductCategoryName, ImageSourcePropType> = {
  "RO Water Purifiers": PRODUCT_STUDIO_IMAGES.roPurifier,
  "UV Water Purifiers": PRODUCT_STUDIO_IMAGES.uvPurifier,
  "Water Dispensers": PRODUCT_STUDIO_IMAGES.waterDispenser,
  "Water Pumps": PRODUCT_STUDIO_IMAGES.waterPump,
  "RO Membranes": PRODUCT_STUDIO_IMAGES.roMembrane,
  "Filter Cartridges": PRODUCT_STUDIO_IMAGES.filterCartridge,
  "Spare Parts": PRODUCT_STUDIO_IMAGES.spareParts,
};

/**
 * Resolves the stored image key for a product based on its name and category.
 * This key can also be saved in Firestore `products` documents as `imageKey`.
 */
export function resolveProductImageKey(
  productName: string,
  category: ProductCategoryName
): ProductImageKey {
  const normalizedName = productName.toLowerCase();

  if (
    normalizedName.includes("bottle pump") ||
    (normalizedName.includes("usb") && normalizedName.includes("pump")) ||
    normalizedName.includes("rechargeable")
  ) {
    return "usbBottlePump";
  }

  if (category === "RO Water Purifiers") {
    if (normalizedName.includes("commercial") || normalizedName.includes("lph")) {
      return "commercialRo";
    }
    if (normalizedName.includes("undersink") || normalizedName.includes("under-sink")) {
      return "underSinkRo";
    }
    if (
      normalizedName.includes("ro+uv") ||
      normalizedName.includes("ro + uv") ||
      (normalizedName.includes("ro") && normalizedName.includes("uv")) ||
      normalizedName.includes("copper") ||
      normalizedName.includes("smartsense") ||
      normalizedName.includes("stainless")
    ) {
      return "roUvPurifier";
    }
    return "roPurifier";
  }

  if (category === "UV Water Purifiers") {
    if (normalizedName.includes("gravity") || normalizedName.includes("non-electric")) {
      return "gravityPurifier";
    }
    if (
      normalizedName.includes("online") ||
      normalizedName.includes("under-counter") ||
      normalizedName.includes("commercial") ||
      normalizedName.includes("sterilizer")
    ) {
      return "onlineUv";
    }
    return "uvPurifier";
  }

  if (category === "Water Dispensers") {
    if (
      normalizedName.includes("bottom-load") ||
      normalizedName.includes("cooling cabinet") ||
      normalizedName.includes("built-in")
    ) {
      return "bottomLoadDispenser";
    }
    return "waterDispenser";
  }

  if (category === "Water Pumps") return "waterPump";
  if (category === "RO Membranes") return "roMembrane";
  if (category === "Filter Cartridges") return "filterCartridge";
  return "spareParts";
}

/**
 * Resolves a React Native image source from an explicit Firestore `imageKey`
 * or dynamically from the product's name and category.
 */
export function resolveProductImage(
  productName: string,
  category: ProductCategoryName,
  imageKey?: string
): ImageSourcePropType {
  if (imageKey && imageKey in PRODUCT_STUDIO_IMAGES) {
    return PRODUCT_STUDIO_IMAGES[imageKey as ProductImageKey];
  }
  const resolvedKey = resolveProductImageKey(productName, category);
  return PRODUCT_STUDIO_IMAGES[resolvedKey];
}

/**
 * Returns the default local bundled product image matching a given product category.
 */
export function getCategoryFallbackImage(
  category: ProductCategoryName
): ImageSourcePropType {
  return CATEGORY_PRODUCT_IMAGES[category] ?? PRODUCT_STUDIO_IMAGES.roPurifier;
}
