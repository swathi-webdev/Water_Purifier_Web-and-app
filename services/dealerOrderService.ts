/**
 * Firestore Dealer Bulk Orders Service
 *
 * Handles wholesale bulk ordering strictly for approved dealers:
 * - Verifies dealer approval status and live Firestore product wholesale prices/stock.
 * - Creates bulk orders in the `dealerOrders` collection.
 * - Reads dealer bulk order history and cancels Pending bulk orders.
 */

import {
  addDoc,
  collection,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  serverTimestamp,
  updateDoc,
  where,
} from "firebase/firestore";

import { ensureFirebaseConfigured, logFirebaseOperationError } from "./authService";
import { auth, db } from "./firebaseConfig";
import { createUserNotificationInFirestore } from "./notificationService";
import type { OrderStatus, PaymentMethod, PaymentStatus } from "./orderService";

export interface DealerBulkOrderItem {
  productId: string;
  productName: string;
  category: string;
  wholesalePrice: number;
  quantity: number;
  lineTotal: number;
}

export interface DealerBulkOrder {
  id: string;
  orderCode: string;
  dealerId: string;
  dealerName: string;
  businessName: string;
  businessAddress: string;
  dealerPhone: string;
  items: DealerBulkOrderItem[];
  totalUnits: number;
  totalAmount: number;
  notes?: string;
  status: OrderStatus;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  createdAtMs: number;
  createdAtLabel: string;
}

export interface PlaceDealerBulkOrderInput {
  dealerId: string;
  dealerName: string;
  businessName: string;
  businessAddress: string;
  dealerPhone: string;
  dealerEmail: string;
  items: Array<{ productId: string; quantity: number }>;
  paymentMethod?: PaymentMethod;
  notes?: string;
}

function formatDealerOrderDate(rawValue: unknown): { ms: number; label: string } {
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

  return {
    ms: Date.now(),
    label: new Date().toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    }),
  };
}

function normalizeDealerOrderStatus(rawStatus: unknown): OrderStatus {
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

function mapFirestoreDealerOrder(
  documentId: string,
  data: Record<string, unknown>
): DealerBulkOrder {
  const rawItems = Array.isArray(data.items) ? data.items : [];
  const items: DealerBulkOrderItem[] = rawItems.map((raw) => {
    const item = (raw ?? {}) as Record<string, unknown>;
    const wholesalePrice = Number(item.wholesalePrice ?? 0);
    const quantity = Math.max(1, Number(item.quantity ?? 1));
    return {
      productId: String(item.productId ?? ""),
      productName: String(item.productName ?? "AquaPure Wholesale SKU"),
      category: String(item.category ?? "RO Water Purifiers"),
      wholesalePrice,
      quantity,
      lineTotal: Number(item.lineTotal ?? wholesalePrice * quantity),
    };
  });

  const timeInfo = formatDealerOrderDate(data.createdAt);

  return {
    id: documentId,
    orderCode: String(
      data.orderCode ?? `DL-${documentId.slice(0, 6).toUpperCase()}`
    ),
    dealerId: String(data.dealerId ?? ""),
    dealerName: String(data.dealerName ?? ""),
    businessName: String(data.businessName ?? ""),
    businessAddress: String(data.businessAddress ?? ""),
    dealerPhone: String(data.dealerPhone ?? ""),
    items,
    totalUnits: Number(
      data.totalUnits ?? items.reduce((sum, item) => sum + item.quantity, 0)
    ),
    totalAmount: Number(data.totalAmount ?? 0),
    notes: data.notes ? String(data.notes) : undefined,
    status: normalizeDealerOrderStatus(data.status),
    paymentMethod:
      data.paymentMethod === "razorpay_pending" ? "razorpay_pending" : "cod",
    paymentStatus:
      data.paymentStatus === "Paid" || data.paymentStatus === "Failed"
        ? data.paymentStatus
        : "Pending",
    createdAtMs: timeInfo.ms,
    createdAtLabel: timeInfo.label,
  };
}

/**
 * Validates approved dealer status and live Firestore wholesale pricing/stock,
 * then writes a new wholesale bulk order into `dealerOrders`.
 */
export async function placeDealerBulkOrderInFirestore(
  input: PlaceDealerBulkOrderInput
): Promise<DealerBulkOrder> {
  ensureFirebaseConfigured();

  if (!auth.currentUser || auth.currentUser.uid !== input.dealerId) {
    throw new Error("Please sign in again before placing a bulk order.");
  }

  const selectedEntries = input.items.filter((item) => item.quantity > 0);
  if (selectedEntries.length === 0) {
    throw new Error("Select at least 1 unit before placing a wholesale order.");
  }

  // Re-verify live dealer approval status in Firestore before ordering.
  const dealerProfileSnap = await getDoc(doc(db, "users", input.dealerId));
  if (!dealerProfileSnap.exists()) {
    throw new Error("Dealer profile not found.");
  }

  const dealerProfileData = dealerProfileSnap.data();
  if (
    dealerProfileData.role !== "dealer" ||
    dealerProfileData.dealerStatus !== "approved"
  ) {
    throw new Error(
      "Only approved dealers can place wholesale bulk orders."
    );
  }

  // Verify live Firestore stock and compute authoritative wholesale pricing.
  const verifiedItems: DealerBulkOrderItem[] = [];

  for (const entry of selectedEntries) {
    const productSnap = await getDoc(doc(db, "products", entry.productId));
    if (!productSnap.exists()) {
      throw new Error("A selected wholesale product is no longer available.");
    }

    const productData = productSnap.data() as Record<string, unknown>;
    const productName = String(productData.name ?? "AquaPure Product");
    const isActive = productData.isActive !== false;
    const availableStock = Number(productData.stock ?? 0);
    const retailPrice = Number(productData.price ?? 0);
    const wholesalePrice = Number(
      productData.wholesalePrice ?? Math.round(retailPrice * 0.75)
    );

    if (!isActive || availableStock <= 0) {
      throw new Error(`${productName} is currently out of wholesale stock.`);
    }

    if (entry.quantity > availableStock) {
      throw new Error(
        `Only ${availableStock} unit(s) of ${productName} are available.`
      );
    }

    verifiedItems.push({
      productId: productSnap.id,
      productName,
      category: String(productData.category ?? "RO Water Purifiers"),
      wholesalePrice,
      quantity: entry.quantity,
      lineTotal: wholesalePrice * entry.quantity,
    });
  }

  const totalUnits = verifiedItems.reduce((sum, item) => sum + item.quantity, 0);
  const totalAmount = verifiedItems.reduce((sum, item) => sum + item.lineTotal, 0);
  const orderCode = `DL-${new Date().getFullYear()}-${String(Date.now()).slice(
    -6
  )}`;

  const orderDoc = {
    orderCode,
    dealerId: input.dealerId,
    dealerName: input.dealerName.trim(),
    businessName: input.businessName.trim(),
    businessAddress: input.businessAddress.trim(),
    dealerPhone: input.dealerPhone.trim(),
    dealerEmail: input.dealerEmail.trim().toLowerCase(),
    items: verifiedItems,
    totalUnits,
    totalAmount,
    notes: input.notes?.trim() ?? "",
    status: "Pending" as const,
    paymentMethod: input.paymentMethod ?? ("cod" as const),
    paymentStatus: "Pending" as const,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    const createdRef = await addDoc(collection(db, "dealerOrders"), orderDoc);
    console.log(
      `[AquaPure DealerOrders] Created bulk order ${orderCode} (docId=${createdRef.id})`
    );

    await createUserNotificationInFirestore({
      userId: input.dealerId,
      type: "Order confirmation",
      title: `Bulk Order ${orderCode} Submitted`,
      message: `${totalUnits} wholesale unit(s) totaling ₹${totalAmount.toLocaleString("en-IN")} received and Pending confirmation.`,
      relatedId: createdRef.id,
    });

    return {
      id: createdRef.id,
      orderCode,
      dealerId: orderDoc.dealerId,
      dealerName: orderDoc.dealerName,
      businessName: orderDoc.businessName,
      businessAddress: orderDoc.businessAddress,
      dealerPhone: orderDoc.dealerPhone,
      items: verifiedItems,
      totalUnits,
      totalAmount,
      notes: orderDoc.notes || undefined,
      status: "Pending",
      paymentMethod: orderDoc.paymentMethod,
      paymentStatus: "Pending",
      createdAtMs: Date.now(),
      createdAtLabel: new Date().toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      }),
    };
  } catch (error) {
    logFirebaseOperationError("Place Dealer Bulk Order", error);
    throw error;
  }
}

/**
 * Fetches all bulk orders placed by the signed-in dealer from `dealerOrders`.
 */
export async function fetchDealerBulkOrdersFromFirestore(
  dealerId: string
): Promise<DealerBulkOrder[]> {
  ensureFirebaseConfigured();

  try {
    const dealerOrdersQuery = query(
      collection(db, "dealerOrders"),
      where("dealerId", "==", dealerId)
    );
    const snapshot = await getDocs(dealerOrdersQuery);

    const orders = snapshot.docs.map((orderDoc) =>
      mapFirestoreDealerOrder(
        orderDoc.id,
        orderDoc.data() as Record<string, unknown>
      )
    );

    return orders.sort((a, b) => b.createdAtMs - a.createdAtMs);
  } catch (error) {
    logFirebaseOperationError("Fetch Dealer Bulk Orders", error);
    throw error;
  }
}

/**
 * Subscribes in real time to all bulk orders placed by the signed-in dealer.
 */
export function subscribeDealerBulkOrdersFromFirestore(
  dealerId: string,
  onUpdate: (orders: DealerBulkOrder[]) => void,
  onError?: (error: unknown) => void
): () => void {
  ensureFirebaseConfigured();

  const dealerOrdersQuery = query(
    collection(db, "dealerOrders"),
    where("dealerId", "==", dealerId)
  );

  return onSnapshot(
    dealerOrdersQuery,
    (snapshot) => {
      const orders = snapshot.docs
        .map((orderDoc) =>
          mapFirestoreDealerOrder(
            orderDoc.id,
            orderDoc.data() as Record<string, unknown>
          )
        )
        .sort((a, b) => b.createdAtMs - a.createdAtMs);
      onUpdate(orders);
    },
    (error) => {
      logFirebaseOperationError("Subscribe Dealer Bulk Orders", error);
      onError?.(error);
    }
  );
}

/**
 * Allows an approved dealer to cancel their own Pending bulk order.
 */
export async function cancelPendingDealerBulkOrder(
  orderId: string,
  dealerId: string
): Promise<void> {
  ensureFirebaseConfigured();

  const orderRef = doc(db, "dealerOrders", orderId);
  const snapshot = await getDoc(orderRef);

  if (!snapshot.exists()) {
    throw new Error("Bulk order not found.");
  }

  const orderData = snapshot.data();
  if (orderData.dealerId !== dealerId) {
    throw new Error("You can only cancel your own bulk orders.");
  }

  if (orderData.status !== "Pending") {
    throw new Error("Only Pending bulk orders can be cancelled.");
  }

  await updateDoc(orderRef, {
    status: "Cancelled",
    updatedAt: serverTimestamp(),
  });
}
