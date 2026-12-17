/**
 * Firestore Shopping Cart Service
 *
 * Syncs a signed-in customer's shopping cart to the Cloud Firestore `carts/{uid}`
 * collection so cart items persist across sessions and devices.
 */

import { doc, getDoc, serverTimestamp, setDoc } from "firebase/firestore";
import { Platform } from "react-native";

import { db, isFirebaseConfigured } from "./firebaseConfig";
import {
  fetchFirestoreDocViaRest,
  isPermissionDeniedError,
  raceFirstSuccess,
  withFirestoreTimeout,
} from "./firestoreRestHelper";

export interface StoredCartItem {
  productId: string;
  name: string;
  category: string;
  price: number;
  stock: number;
  imageUrl: string;
  imageKey?: string;
  quantity: number;
}

/**
 * Loads the saved cart items array from Firestore `carts/{userId}`.
 */
export async function fetchUserCartFromFirestore(
  userId: string
): Promise<StoredCartItem[]> {
  if (!isFirebaseConfigured || !userId) {
    return [];
  }

  const readCartViaSdk = async (): Promise<Record<string, unknown> | null> => {
    const cartSnapshot = await withFirestoreTimeout(
      getDoc(doc(db, "carts", userId)),
      3500
    );
    return cartSnapshot.exists()
      ? (cartSnapshot.data() as Record<string, unknown>)
      : null;
  };

  let cartData: Record<string, unknown> | null = null;
  if (Platform.OS !== "web") {
    cartData = await raceFirstSuccess([
      readCartViaSdk(),
      fetchFirestoreDocViaRest("carts", userId),
    ]);
  } else {
    try {
      cartData = await readCartViaSdk();
    } catch (sdkError) {
      if (isPermissionDeniedError(sdkError)) {
        throw sdkError;
      }
      cartData = await fetchFirestoreDocViaRest("carts", userId);
    }
  }

  if (!cartData) {
    return [];
  }

  const rawItems = cartData.items;
  if (!Array.isArray(rawItems)) {
    return [];
  }

  return rawItems
    .map((item) => ({
      productId: String(item.productId ?? ""),
      name: String(item.name ?? "AquaPure Product"),
      category: String(item.category ?? "RO Water Purifiers"),
      price: Number(item.price ?? 0),
      stock: Number(item.stock ?? 0),
      imageUrl: String(item.imageUrl ?? ""),
      imageKey: item.imageKey ? String(item.imageKey) : undefined,
      quantity: Math.max(1, Number(item.quantity ?? 1)),
    }))
    .filter((item) => Boolean(item.productId));
}

/**
 * Saves the customer's cart items into Firestore `carts/{userId}`.
 */
export async function saveUserCartToFirestore(
  userId: string,
  items: StoredCartItem[]
): Promise<void> {
  if (!isFirebaseConfigured || !userId) {
    return;
  }

  await setDoc(doc(db, "carts", userId), {
    userId,
    items,
    updatedAt: serverTimestamp(),
  });
}

/**
 * Clears all items in Firestore `carts/{userId}` after an order is placed.
 */
export async function clearUserCartInFirestore(userId: string): Promise<void> {
  await saveUserCartToFirestore(userId, []);
}
