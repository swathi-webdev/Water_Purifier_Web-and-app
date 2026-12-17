/**
 * Products Context
 *
 * Fetches active products from the Cloud Firestore `products` collection
 * and shares loading, empty, and error states across Home, Categories, and Product Details.
 */

import { collection, onSnapshot } from "firebase/firestore";
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";

import type { Product } from "../data/catalogData";
import { db, isFirebaseConfigured } from "../services/firebaseConfig";
import {
  classifyFirebaseError,
  type FirebaseErrorCategory,
} from "../services/firebaseErrorHelper";
import {
  fetchAvailableProductsFromFirestore,
  normalizeFirestoreProduct,
  seedSampleProductsToFirestore,
} from "../services/productService";

interface ProductsContextValue {
  productList: Product[];
  isLoadingProducts: boolean;
  isSeedingProducts: boolean;
  productsErrorTitle: string | null;
  productsErrorCategory: FirebaseErrorCategory | null;
  productsErrorMessage: string | null;
  refreshProducts: () => Promise<void>;
  seedCatalogToFirestore: () => Promise<number>;
}

const ProductsContext = createContext<ProductsContextValue | undefined>(
  undefined
);

export function ProductsProvider({ children }: { children: React.ReactNode }) {
  const [productList, setProductList] = useState<Product[]>([]);
  const [isLoadingProducts, setIsLoadingProducts] = useState(true);
  const [isSeedingProducts, setIsSeedingProducts] = useState(false);
  const [productsErrorTitle, setProductsErrorTitle] = useState<string | null>(
    null
  );
  const [productsErrorCategory, setProductsErrorCategory] =
    useState<FirebaseErrorCategory | null>(null);
  const [productsErrorMessage, setProductsErrorMessage] = useState<string | null>(
    null
  );

  // Fetch all active products from Firestore `products` collection.
  const refreshProducts = useCallback(async () => {
    setIsLoadingProducts(true);
    setProductsErrorTitle(null);
    setProductsErrorCategory(null);
    setProductsErrorMessage(null);

    try {
      const firestoreProducts = await fetchAvailableProductsFromFirestore();
      setProductList(firestoreProducts);
    } catch (error) {
      const classified = classifyFirebaseError(error);
      console.warn(
        `[AquaPure Products] Failed to load (${classified.category}):`,
        error
      );
      setProductsErrorTitle(classified.title);
      setProductsErrorCategory(classified.category);
      setProductsErrorMessage(classified.message);
      setProductList([]);
    } finally {
      setIsLoadingProducts(false);
    }
  }, []);

  useEffect(() => {
    refreshProducts();

    if (!isFirebaseConfigured) return;

    const unsubscribe = onSnapshot(
      collection(db, "products"),
      (snapshot) => {
        const liveProducts = snapshot.docs
          .map((d) =>
            normalizeFirestoreProduct(d.id, d.data() as Record<string, unknown>)
          )
          .filter((product) => product.isActive);
        setProductList(liveProducts);
        setProductsErrorTitle(null);
        setProductsErrorCategory(null);
        setProductsErrorMessage(null);
        setIsLoadingProducts(false);
      },
      () => {
        // Keep initial REST/SDK result if snapshot stream is temporarily unavailable.
      }
    );

    return () => unsubscribe();
  }, [refreshProducts]);

  // Upload the 54 AquaPure catalog products into Firestore if the collection is empty.
  async function seedCatalogToFirestore(): Promise<number> {
    setIsSeedingProducts(true);
    try {
      const uploadedCount = await seedSampleProductsToFirestore();
      await refreshProducts();
      return uploadedCount;
    } finally {
      setIsSeedingProducts(false);
    }
  }

  return (
    <ProductsContext.Provider
      value={{
        productList,
        isLoadingProducts,
        isSeedingProducts,
        productsErrorTitle,
        productsErrorCategory,
        productsErrorMessage,
        refreshProducts,
        seedCatalogToFirestore,
      }}>
      {children}
    </ProductsContext.Provider>
  );
}

export function useProducts() {
  const context = useContext(ProductsContext);
  if (!context) {
    throw new Error("useProducts must be used inside a ProductsProvider");
  }
  return context;
}
