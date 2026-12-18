/**
 * Firestore Customer Orders Service
 *
 * Handles order calculation, live Firestore product price & stock validation,
 * creating customer orders in the `orders` collection, reading order history,
 * fetching single order details, and cancelling pending orders.
 */

import {
  addDoc,
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  updateDoc,
  where,
} from "firebase/firestore";

import {
  resolveProductImageKey,
  type ProductImageKey,
} from "../constants/productImages";
import type { ProductCategoryName } from "../data/catalogData";
import { ensureFirebaseConfigured, logFirebaseOperationError } from "./authService";
import { clearUserCartInFirestore } from "./cartService";
import { auth, db } from "./firebaseConfig";
import { createUserNotificationInFirestore } from "./notificationService";
import { sanitizeProductImageUrl } from "../utils/productImageUrl";

export type OrderStatus =
  | "Pending"
  | "Confirmed"
  | "Processing"
  | "Shipped"
  | "Delivered"
  | "Cancelled";

export type PaymentMethod = "cod" | "razorpay_pending";
export type PaymentStatus = "Pending" | "Paid" | "Failed";

export interface DeliveryAddress {
  fullName: string;
  phone: string;
  addressLine: string;
  pincode: string;
  city: string;
  state: string;
}

export interface OrderItem {
  productId: string;
  productName: string;
  category: string;
  unitPrice: number;
  quantity: number;
  lineTotal: number;
  imageUrl: string;
  imageKey: ProductImageKey;
}

export interface CustomerOrder {
  id: string;
  orderNumber: string;
  userId: string;
  customerEmail: string;
  items: OrderItem[];
  subtotal: number;
  deliveryFee: number;
  totalAmount: number;
  shippingAddress: DeliveryAddress;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  razorpayOrderId?: string;
  razorpayPaymentId?: string;
  status: OrderStatus;
  createdAtMs: number;
  createdAtLabel: string;
}

export interface PlaceCustomerOrderInput {
  userId: string;
  customerEmail: string;
  cartItems: Array<{ productId: string; quantity: number }>;
  shippingAddress: DeliveryAddress;
  paymentMethod: PaymentMethod;
}

/**
 * Standard AquaPure delivery fee calculation (free delivery on orders >= ₹1,000).
 */
export function calculateOrderDeliveryFee(subtotal: number): number {
  if (subtotal <= 0 || subtotal >= 1000) {
    return 0;
  }
  return 80;
}

function formatFirestoreTimestamp(rawValue: unknown): {
  ms: number;
  label: string;
} {
  if (
    rawValue &&
    typeof rawValue === "object" &&
    "toDate" in rawValue &&
    typeof (rawValue as { toDate?: () => Date }).toDate === "function"
  ) {
    const date = (rawValue as { toDate: () => Date }).toDate();
    return {
      ms: date.getTime(),
      label: date.toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      }),
    };
  }

  const now = new Date();
  return {
    ms: now.getTime(),
    label: now.toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    }),
  };
}

function normalizeOrderStatus(rawStatus: unknown): OrderStatus {
  const value = String(rawStatus ?? "Pending");
  const validStatuses: OrderStatus[] = [
    "Pending",
    "Confirmed",
    "Processing",
    "Shipped",
    "Delivered",
    "Cancelled",
  ];
  return validStatuses.includes(value as OrderStatus)
    ? (value as OrderStatus)
    : "Pending";
}

function mapFirestoreOrder(
  documentId: string,
  data: Record<string, unknown>
): CustomerOrder {
  const rawItems = Array.isArray(data.items) ? data.items : [];
  const mappedItems: OrderItem[] = rawItems.map((rawItem) => {
    const item = (rawItem ?? {}) as Record<string, unknown>;
    const productName = String(item.productName ?? "AquaPure Product");
    const category = String(
      item.category ?? "RO Water Purifiers"
    ) as ProductCategoryName;
    const unitPrice = Number(item.unitPrice ?? 0);
    const quantity = Math.max(1, Number(item.quantity ?? 1));
    const imageKey = item.imageKey
      ? (String(item.imageKey) as ProductImageKey)
      : resolveProductImageKey(productName, category);

    return {
      productId: String(item.productId ?? ""),
      productName,
      category,
      unitPrice,
      quantity,
      lineTotal: Number(item.lineTotal ?? unitPrice * quantity),
      imageUrl: sanitizeProductImageUrl(item.imageUrl),
      imageKey,
    };
  });

  const rawAddress = (data.shippingAddress ?? {}) as Record<string, unknown>;
  const timeInfo = formatFirestoreTimestamp(data.createdAt);

  return {
    id: documentId,
    orderNumber: String(data.orderNumber ?? `AQP-${documentId.slice(0, 6).toUpperCase()}`),
    userId: String(data.userId ?? ""),
    customerEmail: String(data.customerEmail ?? ""),
    items: mappedItems,
    subtotal: Number(data.subtotal ?? 0),
    deliveryFee: Number(data.deliveryFee ?? 0),
    totalAmount: Number(data.totalAmount ?? 0),
    shippingAddress: {
      fullName: String(rawAddress.fullName ?? ""),
      phone: String(rawAddress.phone ?? ""),
      addressLine: String(rawAddress.addressLine ?? ""),
      pincode: String(rawAddress.pincode ?? ""),
      city: String(rawAddress.city ?? ""),
      state: String(rawAddress.state ?? ""),
    },
    paymentMethod:
      data.paymentMethod === "razorpay_pending" ? "razorpay_pending" : "cod",
    paymentStatus:
      data.paymentStatus === "Paid" || data.paymentStatus === "Failed"
        ? data.paymentStatus
        : "Pending",
    razorpayOrderId:
      typeof data.razorpayOrderId === "string"
        ? data.razorpayOrderId
        : undefined,
    razorpayPaymentId:
      typeof data.razorpayPaymentId === "string"
        ? data.razorpayPaymentId
        : undefined,
    status: normalizeOrderStatus(data.status),
    createdAtMs: timeInfo.ms,
    createdAtLabel: timeInfo.label,
  };
}

/**
 * Places a customer order in Firestore `orders` after checking live product
 * availability, active status, stock, and authoritative Firestore pricing.
 * Customer clients do not decrement product stock directly (handled by admin/backend).
 */
export async function placeCustomerOrderInFirestore(
  input: PlaceCustomerOrderInput
): Promise<CustomerOrder> {
  ensureFirebaseConfigured();

  if (!auth.currentUser || auth.currentUser.uid !== input.userId) {
    throw new Error("Please sign in again before placing your order.");
  }

  if (input.cartItems.length === 0) {
    throw new Error("Your cart is empty. Add products before checking out.");
  }

  const verifiedItems: OrderItem[] = [];

  for (const cartEntry of input.cartItems) {
    const productRef = doc(db, "products", cartEntry.productId);
    const productSnap = await getDoc(productRef);

    if (!productSnap.exists()) {
      throw new Error("One of the products in your cart is no longer available.");
    }

    const productData = productSnap.data() as Record<string, unknown>;
    const productName = String(productData.name ?? "AquaPure Water Purifier");
    const isActive = productData.isActive !== false;
    const availableStock = Number(productData.stock ?? 0);
    const unitPrice = Number(productData.price ?? 0);
    const category = String(
      productData.category ?? "RO Water Purifiers"
    ) as ProductCategoryName;

    if (!isActive || availableStock <= 0) {
      throw new Error(`${productName} is currently out of stock.`);
    }

    if (cartEntry.quantity > availableStock) {
      throw new Error(
        `Only ${availableStock} unit(s) of ${productName} are currently in stock.`
      );
    }

    const imageKey = productData.imageKey
      ? (String(productData.imageKey) as ProductImageKey)
      : resolveProductImageKey(productName, category);

    verifiedItems.push({
      productId: productSnap.id,
      productName,
      category,
      unitPrice,
      quantity: cartEntry.quantity,
      lineTotal: unitPrice * cartEntry.quantity,
      imageUrl: String(productData.imageUrl ?? ""),
      imageKey,
    });
  }

  const subtotal = verifiedItems.reduce((sum, item) => sum + item.lineTotal, 0);
  const deliveryFee = calculateOrderDeliveryFee(subtotal);
  const totalAmount = subtotal + deliveryFee;

  const year = new Date().getFullYear();
  const suffix = String(Date.now()).slice(-6);
  const orderNumber = `AQP-${year}-${suffix}`;

  const orderDocument = {
    orderNumber,
    userId: input.userId,
    customerEmail: input.customerEmail.trim().toLowerCase(),
    items: verifiedItems,
    subtotal,
    deliveryFee,
    totalAmount,
    shippingAddress: {
      fullName: input.shippingAddress.fullName.trim(),
      phone: input.shippingAddress.phone.trim(),
      addressLine: input.shippingAddress.addressLine.trim(),
      pincode: input.shippingAddress.pincode.trim(),
      city: input.shippingAddress.city.trim(),
      state: input.shippingAddress.state.trim(),
    },
    paymentMethod: input.paymentMethod,
    paymentStatus: "Pending" as const,
    status: "Pending" as const,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    const createdRef = await addDoc(collection(db, "orders"), orderDocument);
    console.log(
      `[AquaPure Orders] Created order ${orderNumber} (docId=${createdRef.id})`
    );

    // Clear user's persisted cart cleanly after order creation.
    try {
      await clearUserCartInFirestore(input.userId);
    } catch (cartClearError) {
      logFirebaseOperationError("Cart Clear After Order", cartClearError);
    }

    // Create an in-app Order Confirmation notification in Firestore.
    await createUserNotificationInFirestore({
      userId: input.userId,
      type: "Order confirmation",
      title: `Order ${orderNumber} Placed`,
      message: `Your order of ₹${totalAmount.toLocaleString("en-IN")} (${verifiedItems.length} item(s)) has been received and is Pending confirmation.`,
      relatedId: createdRef.id,
    });

    return {
      id: createdRef.id,
      orderNumber,
      userId: orderDocument.userId,
      customerEmail: orderDocument.customerEmail,
      items: verifiedItems,
      subtotal,
      deliveryFee,
      totalAmount,
      shippingAddress: orderDocument.shippingAddress,
      paymentMethod: orderDocument.paymentMethod,
      paymentStatus: "Pending",
      status: "Pending",
      createdAtMs: Date.now(),
      createdAtLabel: new Date().toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      }),
    };
  } catch (error) {
    logFirebaseOperationError("Place Customer Order", error);
    throw error;
  }
}

/**
 * Fetches all orders belonging to the signed-in customer from Firestore `orders`.
 * Sorts newest-first in JavaScript so no composite Firestore index is required.
 */
export async function fetchCustomerOrdersFromFirestore(
  userId: string
): Promise<CustomerOrder[]> {
  ensureFirebaseConfigured();

  try {
    const ordersQuery = query(
      collection(db, "orders"),
      where("userId", "==", userId)
    );
    const snapshot = await getDocs(ordersQuery);

    const orders = snapshot.docs.map((orderDoc) =>
      mapFirestoreOrder(orderDoc.id, orderDoc.data() as Record<string, unknown>)
    );

    return orders.sort((first, second) => second.createdAtMs - first.createdAtMs);
  } catch (error) {
    logFirebaseOperationError("Fetch Customer Orders", error);
    throw error;
  }
}

/**
 * Fetches a single order by Firestore document ID.
 */
export async function fetchCustomerOrderByIdFromFirestore(
  orderId: string
): Promise<CustomerOrder | null> {
  ensureFirebaseConfigured();

  try {
    const snapshot = await getDoc(doc(db, "orders", orderId));
    if (!snapshot.exists()) {
      return null;
    }

    return mapFirestoreOrder(
      snapshot.id,
      snapshot.data() as Record<string, unknown>
    );
  } catch (error) {
    logFirebaseOperationError(`Fetch Order ${orderId}`, error);
    throw error;
  }
}

/**
 * Allows a customer to cancel their own order only while it is still Pending.
 */
export async function cancelPendingCustomerOrder(
  orderId: string,
  userId: string
): Promise<void> {
  ensureFirebaseConfigured();

  const orderRef = doc(db, "orders", orderId);
  const snapshot = await getDoc(orderRef);

  if (!snapshot.exists()) {
    throw new Error("Order not found.");
  }

  const orderData = snapshot.data();
  if (orderData.userId !== userId) {
    throw new Error("You can only cancel your own orders.");
  }

  if (orderData.status !== "Pending") {
    throw new Error("Only Pending orders can be cancelled.");
  }

  await updateDoc(orderRef, {
    status: "Cancelled",
    updatedAt: serverTimestamp(),
  });
}
