/**
 * Firestore Products Service
 *
 * Handles reading products from the Cloud Firestore `products` collection
 * and normalizing document fields safely for all AquaPure customer screens.
 */

import {
  collection,
  doc,
  getDoc,
  getDocs,
  serverTimestamp,
  setDoc,
} from "firebase/firestore";
import { Platform } from "react-native";

import {
  resolveProductImage,
  resolveProductImageKey,
  type ProductImageKey,
} from "../constants/productImages";
import {
  CATALOG_PRODUCTS,
  PRODUCT_CATEGORIES,
  type Product,
  type ProductCategoryName,
} from "../data/catalogData";
import {
  configuredFirebaseApiKey,
  configuredFirebaseProjectId,
  db,
  firebaseConfigError,
  isFirebaseConfigured,
} from "./firebaseConfig";
import { pickFirstValidImageUrl } from "../utils/productImageUrl";
import {
  buildFirestoreRestHeaders,
  convertRestDocumentToRecord,
  createFirestoreRestError,
  fetchFirestoreDocViaRest,
  isPermissionDeniedError,
  raceFirstSuccess,
  withFirestoreTimeout,
  type FirestoreRestDocument,
} from "./firestoreRestHelper";

const VALID_CATEGORY_NAMES = new Set<string>(
  PRODUCT_CATEGORIES.map((categoryItem) => categoryItem.name)
);

function normalizeCategoryName(rawCategory: unknown): ProductCategoryName {
  const categoryText = String(rawCategory ?? "").trim();
  if (VALID_CATEGORY_NAMES.has(categoryText)) {
    return categoryText as ProductCategoryName;
  }

  const lowerCategory = categoryText.toLowerCase();
  if (lowerCategory.includes("uv") && !lowerCategory.includes("ro")) {
    return "UV Water Purifiers";
  }
  if (lowerCategory.includes("dispenser") || lowerCategory.includes("cooler")) {
    return "Water Dispensers";
  }
  if (lowerCategory.includes("pump")) {
    return "Water Pumps";
  }
  if (lowerCategory.includes("membrane")) {
    return "RO Membranes";
  }
  if (lowerCategory.includes("filter") || lowerCategory.includes("cartridge")) {
    return "Filter Cartridges";
  }
  if (lowerCategory.includes("spare")) {
    return "Spare Parts";
  }
  return "RO Water Purifiers";
}

/**
 * Converts a raw Firestore product document into a safe Product object,
 * attaching a relevant local fallback image if imageUrl is not yet set.
 */
export function normalizeFirestoreProduct(
  documentId: string,
  productData: Record<string, unknown>
): Product {
  const productName = String(productData.name ?? "AquaPure Water Purifier");
  const category = normalizeCategoryName(productData.category);
  const price = Number(productData.price ?? 0);
  const wholesalePrice = Number(
    productData.wholesalePrice ?? Math.round(price * 0.75)
  );

  const rawImageKey = productData.imageKey ? String(productData.imageKey) : undefined;
  const imageKey =
    rawImageKey ?? resolveProductImageKey(productName, category);

  return {
    id: documentId,
    name: productName,
    category,
    description: String(
      productData.description ?? "Genuine AquaPure water purification product."
    ),
    price: Number.isNaN(price) ? 0 : price,
    wholesalePrice: Number.isNaN(wholesalePrice) ? 0 : wholesalePrice,
    stock: Number.isNaN(Number(productData.stock))
      ? 0
      : Number(productData.stock ?? 0),
    imageUrl: pickFirstValidImageUrl(
      productData.imageUrl,
      productData.image,
      productData.photoUrl,
      productData.thumbnail,
      productData.secureUrl
    ),
    imageKey: imageKey as ProductImageKey,
    localImage: resolveProductImage(productName, category, imageKey),
    // Treat products without an explicit isActive field as active so manually added docs appear.
    isActive: productData.isActive !== false,
    isFeatured:
      productData.isFeatured !== undefined ? Boolean(productData.isFeatured) : true,
    isPopular:
      productData.isPopular !== undefined ? Boolean(productData.isPopular) : true,
    isRecentlyAdded:
      productData.isRecentlyAdded !== undefined
        ? Boolean(productData.isRecentlyAdded)
        : true,
    warranty: String(productData.warranty ?? "1 Year Standard Warranty"),
    specifications: Array.isArray(productData.specifications)
      ? productData.specifications.map((line) => String(line))
      : [],
  };
}

const FIRESTORE_SDK_TIMEOUT_MS = 3500;

/**
 * Official Firestore REST fallback for Expo Go when WebChannel transport fails.
 */
async function fetchProductsViaFirestoreRestApi(): Promise<Product[]> {
  const headers = await buildFirestoreRestHeaders();
  const baseUrl = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    configuredFirebaseProjectId
  )}/databases/(default)/documents/products?pageSize=100&key=${encodeURIComponent(
    configuredFirebaseApiKey
  )}`;

  const response = await fetch(baseUrl, { headers });
  if (!response.ok) {
    throw createFirestoreRestError(response.status);
  }

  const payload = (await response.json()) as {
    documents?: FirestoreRestDocument[];
  };

  const documents = Array.isArray(payload.documents) ? payload.documents : [];
  return documents
    .map((restDoc) => {
      const { id, data } = convertRestDocumentToRecord(restDoc);
      return normalizeFirestoreProduct(id, data);
    })
    .filter((product) => product.isActive);
}

/**
 * Official Firestore REST fallback for fetching one product by document ID.
 */
async function fetchProductByIdViaFirestoreRestApi(
  productId: string
): Promise<Product | null> {
  const data = await fetchFirestoreDocViaRest("products", productId);
  if (!data) {
    return null;
  }
  return normalizeFirestoreProduct(productId, data);
}

/**
 * Fetches all active products from the Firestore `products` collection.
 * On native mobile, races the Firestore SDK against the official REST API so
 * stalled WebChannel streams do not delay customer screens.
 */
export async function fetchAvailableProductsFromFirestore(): Promise<Product[]> {
  if (!isFirebaseConfigured) {
    throw new Error(
      firebaseConfigError ??
        "Firebase is not configured yet. Add EXPO_PUBLIC_FIREBASE_* keys to the root .env file and restart Expo with -c."
    );
  }

  const fetchViaSdk = async (): Promise<Product[]> => {
    const productsSnapshot = await withFirestoreTimeout(
      getDocs(collection(db, "products")),
      FIRESTORE_SDK_TIMEOUT_MS
    );

    const fetchedProducts = productsSnapshot.docs.map((productDocument) =>
      normalizeFirestoreProduct(
        productDocument.id,
        productDocument.data() as Record<string, unknown>
      )
    );

    return fetchedProducts.filter((product) => product.isActive);
  };

  if (Platform.OS !== "web") {
    return raceFirstSuccess([fetchViaSdk(), fetchProductsViaFirestoreRestApi()]);
  }

  try {
    return await fetchViaSdk();
  } catch (sdkError) {
    if (isPermissionDeniedError(sdkError)) {
      throw sdkError;
    }
    return fetchProductsViaFirestoreRestApi();
  }
}

/**
 * Fetches a single product document from Firestore by its ID.
 */
export async function fetchProductByIdFromFirestore(
  productId: string
): Promise<Product | null> {
  if (!isFirebaseConfigured) {
    throw new Error(
      firebaseConfigError ??
        "Firebase is not configured yet. Add EXPO_PUBLIC_FIREBASE_* keys to the root .env file and restart Expo with -c."
    );
  }

  const fetchOneViaSdk = async (): Promise<Product | null> => {
    const productSnapshot = await withFirestoreTimeout(
      getDoc(doc(db, "products", productId)),
      FIRESTORE_SDK_TIMEOUT_MS
    );
    if (!productSnapshot.exists()) {
      return null;
    }
    return normalizeFirestoreProduct(
      productSnapshot.id,
      productSnapshot.data() as Record<string, unknown>
    );
  };

  if (Platform.OS !== "web") {
    return raceFirstSuccess([
      fetchOneViaSdk(),
      fetchProductByIdViaFirestoreRestApi(productId),
    ]);
  }

  try {
    return await fetchOneViaSdk();
  } catch (sdkError) {
    if (isPermissionDeniedError(sdkError)) {
      throw sdkError;
    }
    return fetchProductByIdViaFirestoreRestApi(productId);
  }
}

/**
 * Optional helper for initial setup: uploads the 54 AquaPure catalog products
 * into Firestore `products` collection if your collection is currently empty.
 */
export async function seedSampleProductsToFirestore(): Promise<number> {
  if (!isFirebaseConfigured) {
    throw new Error(
      firebaseConfigError ??
        "Firebase is not configured yet. Add EXPO_PUBLIC_FIREBASE_* keys to the root .env file and restart Expo with -c."
    );
  }

  let uploadedCount = 0;

  for (const product of CATALOG_PRODUCTS) {
    const { localImage: _ignoredLocalAsset, ...firestoreFields } = product;
    await setDoc(doc(db, "products", product.id), {
      ...firestoreFields,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    uploadedCount += 1;
  }

  return uploadedCount;
}
