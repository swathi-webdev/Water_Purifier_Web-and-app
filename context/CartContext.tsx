/**
 * Cart Context (Stage 3: AsyncStorage Guest Cart + Cloud Firestore Sync)
 *
 * Manages shopping cart items with live stock validation, persists guest items
 * in AsyncStorage, and syncs authenticated customer carts with Firestore `carts/{uid}`.
 */

import AsyncStorage from "@react-native-async-storage/async-storage";
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { Alert } from "react-native";

import {
  resolveProductImage,
  resolveProductImageKey,
  type ProductImageKey,
} from "../constants/productImages";
import type { Product, ProductCategoryName } from "../data/catalogData";
import {
  clearUserCartInFirestore,
  fetchUserCartFromFirestore,
  saveUserCartToFirestore,
  type StoredCartItem,
} from "../services/cartService";
import { useAuth } from "./AuthContext";
import { useProducts } from "./ProductsContext";

const GUEST_CART_STORAGE_KEY = "@aquapure_guest_cart_v1";

export interface CartItem {
  product: Product;
  quantity: number;
}

interface CartContextValue {
  cartItems: CartItem[];
  isLoadingCart: boolean;
  cartTotalItemCount: number;
  cartSubtotal: number;
  addProductToCart: (product: Product, quantity?: number) => boolean;
  removeProductFromCart: (productId: string) => void;
  increaseCartItemQuantity: (productId: string) => void;
  decreaseCartItemQuantity: (productId: string) => void;
  clearCart: () => void;
  validateCartStock: () => { isValid: boolean; message?: string };
}

const CartContext = createContext<CartContextValue | undefined>(undefined);

function serializeCartItems(items: CartItem[]): StoredCartItem[] {
  return items.map((item) => ({
    productId: item.product.id,
    name: item.product.name,
    category: item.product.category,
    price: item.product.price,
    stock: item.product.stock,
    imageUrl: item.product.imageUrl,
    imageKey: item.product.imageKey,
    quantity: item.quantity,
  }));
}

function hydrateStoredCartItems(
  storedItems: StoredCartItem[],
  liveProducts: Product[]
): CartItem[] {
  const liveById = new Map(liveProducts.map((product) => [product.id, product]));

  return storedItems.map((stored) => {
    const liveProduct = liveById.get(stored.productId);
    if (liveProduct) {
      return {
        product: liveProduct,
        quantity: stored.quantity,
      };
    }

    const fallbackCategory = stored.category as ProductCategoryName;
    const imageKey = (stored.imageKey ??
      resolveProductImageKey(stored.name, fallbackCategory)) as ProductImageKey;

    return {
      product: {
        id: stored.productId,
        name: stored.name,
        category: fallbackCategory,
        description: "AquaPure Water Purifier product",
        price: stored.price,
        wholesalePrice: Math.round(stored.price * 0.75),
        stock: stored.stock,
        imageUrl: stored.imageUrl,
        imageKey,
        localImage: resolveProductImage(stored.name, fallbackCategory, imageKey),
        isActive: true,
        warranty: "1 Year Standard Warranty",
        specifications: [],
      },
      quantity: stored.quantity,
    };
  });
}

export function CartProvider({ children }: { children: React.ReactNode }) {
  const { currentUser, isAuthenticated } = useAuth();
  const { productList } = useProducts();

  const [cartItems, setCartItems] = useState<CartItem[]>([]);
  const [isLoadingCart, setIsLoadingCart] = useState(true);
  const hasHydratedCartRef = useRef(false);

  const activeUserId = isAuthenticated && currentUser ? currentUser.uid : null;

  // Keep cart items synchronized with live Firestore prices and stock.
  const syncedCartItems = useMemo(() => {
    if (productList.length === 0) return cartItems;
    const liveById = new Map(productList.map((product) => [product.id, product]));
    return cartItems.map((item) => {
      const latest = liveById.get(item.product.id);
      return latest ? { ...item, product: latest } : item;
    });
  }, [cartItems, productList]);

  // Persist cart updates either to Firestore (signed in) or AsyncStorage (guest).
  const persistCartItems = useCallback(
    async (itemsToSave: CartItem[], uid: string | null) => {
      const serialized = serializeCartItems(itemsToSave);
      try {
        if (uid) {
          await saveUserCartToFirestore(uid, serialized);
        } else {
          await AsyncStorage.setItem(
            GUEST_CART_STORAGE_KEY,
            JSON.stringify(serialized)
          );
        }
      } catch (error) {
        console.warn("[AquaPure Cart] Could not persist cart:", error);
      }
    },
    []
  );

  // Load initial cart when auth session changes (and merge guest items on login).
  useEffect(() => {
    let isMounted = true;

    async function loadCartForSession() {
      setIsLoadingCart(true);
      try {
        const guestRaw = await AsyncStorage.getItem(GUEST_CART_STORAGE_KEY);
        const guestStored: StoredCartItem[] = guestRaw ? JSON.parse(guestRaw) : [];

        if (activeUserId) {
          const remoteStored = await fetchUserCartFromFirestore(activeUserId);

          // Merge any guest cart items into the signed-in customer's Firestore cart.
          const mergedMap = new Map<string, StoredCartItem>();
          for (const remoteItem of remoteStored) {
            mergedMap.set(remoteItem.productId, remoteItem);
          }
          for (const guestItem of guestStored) {
            const existing = mergedMap.get(guestItem.productId);
            if (existing) {
              mergedMap.set(guestItem.productId, {
                ...existing,
                quantity: Math.min(
                  Math.max(existing.stock, guestItem.stock, 1),
                  existing.quantity + guestItem.quantity
                ),
              });
            } else {
              mergedMap.set(guestItem.productId, guestItem);
            }
          }

          const mergedList = Array.from(mergedMap.values());
          if (guestStored.length > 0) {
            await saveUserCartToFirestore(activeUserId, mergedList);
            await AsyncStorage.removeItem(GUEST_CART_STORAGE_KEY);
          }

          if (isMounted) {
            setCartItems(hydrateStoredCartItems(mergedList, productList));
          }
        } else if (isMounted) {
          setCartItems(hydrateStoredCartItems(guestStored, productList));
        }
      } catch (error) {
        console.warn("[AquaPure Cart] Failed to load persisted cart:", error);
      } finally {
        if (isMounted) {
          hasHydratedCartRef.current = true;
          setIsLoadingCart(false);
        }
      }
    }

    loadCartForSession();
    return () => {
      isMounted = false;
    };
  }, [activeUserId]);

  // Helper that updates state and persists to Firestore or AsyncStorage.
  function updateAndPersistCart(updater: (previous: CartItem[]) => CartItem[]) {
    setCartItems((previousItems) => {
      const nextItems = updater(previousItems);
      if (hasHydratedCartRef.current) {
        persistCartItems(nextItems, activeUserId);
      }
      return nextItems;
    });
  }

  // Add a product to the cart while checking available stock.
  function addProductToCart(product: Product, quantityToAdd = 1): boolean {
    if (!product.isActive || product.stock <= 0) {
      Alert.alert("Out of Stock", `${product.name} is currently unavailable.`);
      return false;
    }

    const existingItem = syncedCartItems.find(
      (item) => item.product.id === product.id
    );
    const currentQuantity = existingItem ? existingItem.quantity : 0;
    const desiredQuantity = currentQuantity + quantityToAdd;

    if (desiredQuantity > product.stock) {
      Alert.alert(
        "Stock Limit Reached",
        `Only ${product.stock} unit(s) of ${product.name} are available in stock.`
      );
      return false;
    }

    updateAndPersistCart((previousItems) => {
      if (previousItems.some((item) => item.product.id === product.id)) {
        return previousItems.map((item) =>
          item.product.id === product.id
            ? { ...item, product, quantity: item.quantity + quantityToAdd }
            : item
        );
      }

      return [...previousItems, { product, quantity: quantityToAdd }];
    });

    return true;
  }

  function removeProductFromCart(productId: string) {
    updateAndPersistCart((previousItems) =>
      previousItems.filter((item) => item.product.id !== productId)
    );
  }

  function increaseCartItemQuantity(productId: string) {
    const targetItem = syncedCartItems.find(
      (item) => item.product.id === productId
    );
    if (!targetItem) return;

    if (targetItem.quantity >= targetItem.product.stock) {
      Alert.alert(
        "Stock Limit Reached",
        `Maximum available stock is ${targetItem.product.stock} unit(s).`
      );
      return;
    }

    updateAndPersistCart((previousItems) =>
      previousItems.map((item) =>
        item.product.id === productId
          ? { ...item, quantity: item.quantity + 1 }
          : item
      )
    );
  }

  function decreaseCartItemQuantity(productId: string) {
    updateAndPersistCart((previousItems) =>
      previousItems
        .map((item) =>
          item.product.id === productId
            ? { ...item, quantity: item.quantity - 1 }
            : item
        )
        .filter((item) => item.quantity > 0)
    );
  }

  function clearCart() {
    setCartItems([]);
    if (activeUserId) {
      clearUserCartInFirestore(activeUserId).catch((error) =>
        console.warn("[AquaPure Cart] Failed to clear Firestore cart:", error)
      );
    } else {
      AsyncStorage.removeItem(GUEST_CART_STORAGE_KEY).catch(() => undefined);
    }
  }

  function validateCartStock(): { isValid: boolean; message?: string } {
    if (syncedCartItems.length === 0) {
      return { isValid: false, message: "Your cart is empty." };
    }

    for (const item of syncedCartItems) {
      if (!item.product.isActive || item.product.stock <= 0) {
        return {
          isValid: false,
          message: `${item.product.name} is currently out of stock. Please remove it before checkout.`,
        };
      }
      if (item.quantity > item.product.stock) {
        return {
          isValid: false,
          message: `Only ${item.product.stock} unit(s) of ${item.product.name} remain in stock.`,
        };
      }
    }

    return { isValid: true };
  }

  const cartTotalItemCount = useMemo(
    () => syncedCartItems.reduce((total, item) => total + item.quantity, 0),
    [syncedCartItems]
  );

  const cartSubtotal = useMemo(
    () =>
      syncedCartItems.reduce(
        (total, item) => total + item.product.price * item.quantity,
        0
      ),
    [syncedCartItems]
  );

  return (
    <CartContext.Provider
      value={{
        cartItems: syncedCartItems,
        isLoadingCart,
        cartTotalItemCount,
        cartSubtotal,
        addProductToCart,
        removeProductFromCart,
        increaseCartItemQuantity,
        decreaseCartItemQuantity,
        clearCart,
        validateCartStock,
      }}>
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const context = useContext(CartContext);
  if (!context) {
    throw new Error("useCart must be used inside a CartProvider");
  }
  return context;
}
