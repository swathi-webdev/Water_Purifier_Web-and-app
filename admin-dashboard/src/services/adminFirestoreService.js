/**
 * Admin Firestore Operations Service
 *
 * Centralizes all Firestore queries and administrative updates for products,
 * categories, customer & dealer orders, dealer approvals, service desk,
 * customer directory, notifications, and audit logs (`adminLogs`).
 */

import {
  createUserWithEmailAndPassword,
  deleteUser,
  signOut,
} from "firebase/auth";
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from "firebase/firestore";

import { db, getSecondaryAuth } from "./firebaseConfig";

export const DEFAULT_PRODUCT_CATEGORIES = [
  "RO Water Purifiers",
  "UV Water Purifiers",
  "Water Dispensers",
  "Water Pumps",
  "RO Membranes",
  "Filter Cartridges",
  "Spare Parts",
];

function toMillis(rawTimestamp) {
  if (rawTimestamp && typeof rawTimestamp.toDate === "function") {
    return rawTimestamp.toDate().getTime();
  }
  return 0;
}

function formatDateLabel(rawTimestamp) {
  if (rawTimestamp && typeof rawTimestamp.toDate === "function") {
    return rawTimestamp.toDate().toLocaleString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  }
  return "Recent";
}

/**
 * Records an administrative action in the `adminLogs` collection.
 */
export async function recordAdminActivityLog({
  adminEmail,
  action,
  targetCollection,
  details,
}) {
  try {
    await addDoc(collection(db, "adminLogs"), {
      adminEmail: adminEmail ?? "admin",
      action,
      targetCollection,
      details,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    console.warn("Could not write adminLogs entry:", error);
  }
}

async function sendUserNotification({ userId, type, title, message, relatedId }) {
  if (!userId) return;
  try {
    await addDoc(collection(db, "notifications"), {
      userId,
      type,
      title,
      message,
      relatedId: relatedId ?? "",
      isRead: false,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    console.warn("Could not send user notification:", error);
  }
}

/**
 * Builds overview KPI counts and recent activity logs from Firestore snapshots.
 */
function buildDashboardOverviewFromSnaps({
  productsSnap,
  usersSnap,
  ordersSnap,
  dealerOrdersSnap,
  servicesSnap,
  applicationsSnap,
  logsSnap,
}) {
  let totalCustomers = 0;
  let totalApprovedDealers = 0;
  usersSnap?.forEach((u) => {
    const data = u.data();
    if (data.role === "customer") totalCustomers += 1;
    if (data.role === "dealer" && data.dealerStatus === "approved") {
      totalApprovedDealers += 1;
    }
  });

  const pendingApplications = applicationsSnap
    ? applicationsSnap.docs.filter((d) => d.data().status === "pending").length
    : 0;

  let pendingOrders = 0;
  let completedOrders = 0;
  const countOrderStatus = (snap) => {
    snap?.forEach((o) => {
      const status = o.data().status;
      if (status === "Delivered") completedOrders += 1;
      else if (status !== "Cancelled") pendingOrders += 1;
    });
  };
  countOrderStatus(ordersSnap);
  countOrderStatus(dealerOrdersSnap);

  const pendingServiceRequests = servicesSnap
    ? servicesSnap.docs.filter(
        (s) => s.data().status === "Pending" || s.data().status === "Assigned"
      ).length
    : 0;

  const recentActivities = (logsSnap?.docs ?? [])
    .map((logDoc) => {
      const d = logDoc.data();
      return {
        id: logDoc.id,
        action: String(d.action ?? ""),
        details: String(d.details ?? ""),
        adminEmail: String(d.adminEmail ?? ""),
        createdAtMs: toMillis(d.createdAt),
        createdAtLabel: formatDateLabel(d.createdAt),
      };
    })
    .sort((a, b) => b.createdAtMs - a.createdAtMs)
    .slice(0, 12);

  return {
    totalProducts: productsSnap?.size ?? 0,
    totalCustomers,
    totalDealers: totalApprovedDealers,
    pendingApplications,
    pendingOrders,
    completedOrders,
    pendingServiceRequests,
    recentActivities,
  };
}

/**
 * Fetches overview KPI counts and recent activity logs for the Dashboard page.
 */
export async function fetchDashboardOverview() {
  const [
    productsSnap,
    usersSnap,
    ordersSnap,
    dealerOrdersSnap,
    servicesSnap,
    applicationsSnap,
    logsSnap,
  ] = await Promise.all([
    getDocs(collection(db, "products")),
    getDocs(collection(db, "users")),
    getDocs(collection(db, "orders")),
    getDocs(collection(db, "dealerOrders")),
    getDocs(collection(db, "services")),
    getDocs(collection(db, "dealerApplications")),
    getDocs(collection(db, "adminLogs")),
  ]);

  return buildDashboardOverviewFromSnaps({
    productsSnap,
    usersSnap,
    ordersSnap,
    dealerOrdersSnap,
    servicesSnap,
    applicationsSnap,
    logsSnap,
  });
}

/**
 * Subscribes to live Firestore collections backing the Admin Dashboard overview.
 */
export function subscribeDashboardOverview(onUpdate, onError) {
  const state = {
    productsSnap: null,
    usersSnap: null,
    ordersSnap: null,
    dealerOrdersSnap: null,
    servicesSnap: null,
    applicationsSnap: null,
    logsSnap: null,
  };

  const emitIfReady = () => {
    if (
      state.productsSnap &&
      state.usersSnap &&
      state.ordersSnap &&
      state.dealerOrdersSnap &&
      state.servicesSnap &&
      state.applicationsSnap &&
      state.logsSnap
    ) {
      onUpdate(buildDashboardOverviewFromSnaps(state));
    }
  };

  const handleErr = (error) => onError?.(error);

  const unsubscribers = [
    onSnapshot(collection(db, "products"), (snap) => {
      state.productsSnap = snap;
      emitIfReady();
    }, handleErr),
    onSnapshot(collection(db, "users"), (snap) => {
      state.usersSnap = snap;
      emitIfReady();
    }, handleErr),
    onSnapshot(collection(db, "orders"), (snap) => {
      state.ordersSnap = snap;
      emitIfReady();
    }, handleErr),
    onSnapshot(collection(db, "dealerOrders"), (snap) => {
      state.dealerOrdersSnap = snap;
      emitIfReady();
    }, handleErr),
    onSnapshot(collection(db, "services"), (snap) => {
      state.servicesSnap = snap;
      emitIfReady();
    }, handleErr),
    onSnapshot(collection(db, "dealerApplications"), (snap) => {
      state.applicationsSnap = snap;
      emitIfReady();
    }, handleErr),
    onSnapshot(collection(db, "adminLogs"), (snap) => {
      state.logsSnap = snap;
      emitIfReady();
    }, handleErr),
  ];

  return () => unsubscribers.forEach((unsub) => unsub());
}

// ==========================================
// PRODUCT & CATEGORY MANAGEMENT
// ==========================================

function mapAdminProductDoc(p) {
  const d = p.data();
  return {
    id: p.id,
    name: String(d.name ?? ""),
    category: String(d.category ?? "RO Water Purifiers"),
    description: String(d.description ?? ""),
    price: Number(d.price ?? 0),
    wholesalePrice: Number(
      d.wholesalePrice ?? Math.round(Number(d.price ?? 0) * 0.75)
    ),
    stock: Number(d.stock ?? 0),
    imageUrl: String(d.imageUrl ?? d.image ?? d.photoUrl ?? ""),
    warranty: String(d.warranty ?? "1 Year Standard Warranty"),
    isActive: d.isActive !== false,
  };
}

export async function fetchAllProductsForAdmin() {
  const snap = await getDocs(collection(db, "products"));
  return snap.docs.map(mapAdminProductDoc);
}

function normalizeAdminImageUrl(rawUrl) {
  let url = String(rawUrl ?? "").trim().replace(/^["']|["']$/g, "");
  if (!url) return "";
  if (url.startsWith("//")) url = `https:${url}`;
  else if (!/^[a-zA-Z][a-zA-Z\d+\-.]*:/.test(url) && !url.startsWith("data:")) {
    if (url.startsWith("res.cloudinary.com/") || url.startsWith("www.")) {
      url = `https://${url}`;
    }
  }
  return url;
}

export async function saveProductForAdmin(productInput, existingId, adminEmail) {
  const payload = {
    name: productInput.name.trim(),
    category: productInput.category.trim(),
    description: productInput.description.trim(),
    price: Number(productInput.price),
    wholesalePrice: Number(productInput.wholesalePrice),
    stock: Number(productInput.stock),
    imageUrl: normalizeAdminImageUrl(productInput.imageUrl),
    warranty: productInput.warranty.trim() || "1 Year Standard Warranty",
    isActive: Boolean(productInput.isActive),
    updatedAt: serverTimestamp(),
  };

  if (existingId) {
    await updateDoc(doc(db, "products", existingId), payload);
    await recordAdminActivityLog({
      adminEmail,
      action: "Updated Product",
      targetCollection: "products",
      details: `${payload.name} (Price: ₹${payload.price}, Stock: ${payload.stock})`,
    });
    return existingId;
  }

  const created = await addDoc(collection(db, "products"), {
    ...payload,
    isFeatured: true,
    isPopular: true,
    isRecentlyAdded: true,
    createdAt: serverTimestamp(),
  });
  await recordAdminActivityLog({
    adminEmail,
    action: "Added Product",
    targetCollection: "products",
    details: `${payload.name} (${payload.category})`,
  });
  return created.id;
}

export async function toggleProductStatusForAdmin(
  productId,
  nextIsActive,
  productName,
  adminEmail
) {
  await updateDoc(doc(db, "products", productId), {
    isActive: nextIsActive,
    updatedAt: serverTimestamp(),
  });
  await recordAdminActivityLog({
    adminEmail,
    action: nextIsActive ? "Activated Product" : "Deactivated Product",
    targetCollection: "products",
    details: productName,
  });
}

export async function deleteProductForAdmin(productId, productName, adminEmail) {
  await deleteDoc(doc(db, "products", productId));
  await recordAdminActivityLog({
    adminEmail,
    action: "Deleted Product",
    targetCollection: "products",
    details: productName,
  });
}

function mapAdminCategoryDoc(c) {
  return {
    id: c.id,
    name: String(c.data().name ?? ""),
    description: String(c.data().description ?? ""),
  };
}

export async function fetchAllCategoriesForAdmin() {
  const snap = await getDocs(collection(db, "categories"));
  return snap.docs.map(mapAdminCategoryDoc);
}

/**
 * Subscribes in real time to products and categories for the Products Management page.
 */
export function subscribeProductsAndCategories(onUpdate, onError) {
  let products = null;
  let categories = null;

  const emitIfReady = () => {
    if (products !== null && categories !== null) {
      onUpdate({ products, categories });
    }
  };

  const unsubProducts = onSnapshot(
    collection(db, "products"),
    (snap) => {
      products = snap.docs.map(mapAdminProductDoc);
      emitIfReady();
    },
    (error) => onError?.(error)
  );

  const unsubCategories = onSnapshot(
    collection(db, "categories"),
    (snap) => {
      categories = snap.docs.map(mapAdminCategoryDoc);
      emitIfReady();
    },
    (error) => onError?.(error)
  );

  return () => {
    unsubProducts();
    unsubCategories();
  };
}

export async function addCategoryForAdmin(name, description, adminEmail) {
  await addDoc(collection(db, "categories"), {
    name: name.trim(),
    description: description.trim(),
    createdAt: serverTimestamp(),
  });
  await recordAdminActivityLog({
    adminEmail,
    action: "Added Category",
    targetCollection: "categories",
    details: name.trim(),
  });
}

export async function deleteCategoryForAdmin(categoryId, categoryName, adminEmail) {
  await deleteDoc(doc(db, "categories", categoryId));
  await recordAdminActivityLog({
    adminEmail,
    action: "Deleted Category",
    targetCollection: "categories",
    details: categoryName,
  });
}

// ==========================================
// ORDER MANAGEMENT (CUSTOMER & DEALER)
// ==========================================

function buildOrdersFromSnaps(customerSnap, dealerSnap) {
  const customerOrders = customerSnap.docs.map((o) => {
    const d = o.data();
    const addr = d.shippingAddress ?? {};
    return {
      id: o.id,
      collectionName: "orders",
      orderKind: "Customer",
      orderNumber: String(d.orderNumber ?? o.id.slice(0, 8)),
      recipientUserId: String(d.userId ?? ""),
      buyerName: String(addr.fullName ?? d.customerEmail ?? "Customer"),
      buyerContact: String(addr.phone ?? d.customerEmail ?? ""),
      location: [addr.city, addr.state, addr.pincode].filter(Boolean).join(", "),
      items: Array.isArray(d.items) ? d.items : [],
      totalAmount: Number(d.totalAmount ?? 0),
      paymentStatus: String(d.paymentStatus ?? "Pending"),
      paymentMethod: String(d.paymentMethod ?? "cod"),
      status: String(d.status ?? "Pending"),
      createdAtMs: toMillis(d.createdAt),
      createdAtLabel: formatDateLabel(d.createdAt),
    };
  });

  const dealerOrders = dealerSnap.docs.map((o) => {
    const d = o.data();
    return {
      id: o.id,
      collectionName: "dealerOrders",
      orderKind: "Dealer Bulk",
      orderNumber: String(d.orderCode ?? o.id.slice(0, 8)),
      recipientUserId: String(d.dealerId ?? ""),
      buyerName: String(d.businessName ?? d.dealerName ?? "Dealer"),
      buyerContact: String(d.dealerPhone ?? d.dealerEmail ?? ""),
      location: String(d.businessAddress ?? ""),
      items: Array.isArray(d.items) ? d.items : [],
      totalAmount: Number(d.totalAmount ?? 0),
      paymentStatus: String(d.paymentStatus ?? "Pending"),
      paymentMethod: "Wholesale Invoice",
      status: String(d.status ?? "Pending"),
      createdAtMs: toMillis(d.createdAt),
      createdAtLabel: formatDateLabel(d.createdAt),
    };
  });

  return [...customerOrders, ...dealerOrders].sort(
    (a, b) => b.createdAtMs - a.createdAtMs
  );
}

export async function fetchAllOrdersForAdmin() {
  const [customerSnap, dealerSnap] = await Promise.all([
    getDocs(collection(db, "orders")),
    getDocs(collection(db, "dealerOrders")),
  ]);

  return buildOrdersFromSnaps(customerSnap, dealerSnap);
}

/**
 * Subscribes in real time to both customer and dealer orders for Admin Order Management.
 */
export function subscribeOrdersForAdmin(onUpdate, onError) {
  let customerSnap = null;
  let dealerSnap = null;

  const emitIfReady = () => {
    if (customerSnap && dealerSnap) {
      onUpdate(buildOrdersFromSnaps(customerSnap, dealerSnap));
    }
  };

  const unsubCustomer = onSnapshot(
    collection(db, "orders"),
    (snap) => {
      customerSnap = snap;
      emitIfReady();
    },
    (error) => onError?.(error)
  );

  const unsubDealer = onSnapshot(
    collection(db, "dealerOrders"),
    (snap) => {
      dealerSnap = snap;
      emitIfReady();
    },
    (error) => onError?.(error)
  );

  return () => {
    unsubCustomer();
    unsubDealer();
  };
}

export async function updateOrderStatusForAdmin({
  collectionName,
  orderId,
  orderNumber,
  recipientUserId,
  nextStatus,
  adminEmail,
}) {
  await updateDoc(doc(db, collectionName, orderId), {
    status: nextStatus,
    updatedAt: serverTimestamp(),
  });

  await sendUserNotification({
    userId: recipientUserId,
    type: "Order updates",
    title: `Order ${orderNumber} is ${nextStatus}`,
    message: `Your AquaPure order status has been updated to ${nextStatus}.`,
    relatedId: orderId,
  });

  await recordAdminActivityLog({
    adminEmail,
    action: "Updated Order Status",
    targetCollection: collectionName,
    details: `${orderNumber} -> ${nextStatus}`,
  });
}

// ==========================================
// DEALER MANAGEMENT & APPROVALS
// ==========================================

function mapAdminDealerApplicationDoc(d) {
  const data = d.data();
  return {
    id: d.id,
    uid: String(data.uid ?? d.id),
    dealerName: String(data.dealerName ?? ""),
    email: String(data.email ?? ""),
    phone: String(data.phone ?? ""),
    businessName: String(data.businessName ?? ""),
    businessAddress: String(data.businessAddress ?? ""),
    status: String(data.status ?? "pending"),
    rejectionReason: String(data.rejectionReason ?? ""),
    createdAtMs: toMillis(data.createdAt),
    createdAtLabel: formatDateLabel(data.createdAt),
  };
}

export async function fetchDealerApplicationsForAdmin() {
  const snap = await getDocs(collection(db, "dealerApplications"));
  return snap.docs
    .map(mapAdminDealerApplicationDoc)
    .sort((a, b) => b.createdAtMs - a.createdAtMs);
}

/**
 * Subscribes in real time to dealer applications for Admin Dealers Management.
 */
export function subscribeDealerApplications(onUpdate, onError) {
  return onSnapshot(
    collection(db, "dealerApplications"),
    (snap) => {
      const list = snap.docs
        .map(mapAdminDealerApplicationDoc)
        .sort((a, b) => b.createdAtMs - a.createdAtMs);
      onUpdate(list);
    },
    (error) => onError?.(error)
  );
}

export async function approveDealerApplicationForAdmin(
  dealerUid,
  businessName,
  adminEmail
) {
  await updateDoc(doc(db, "dealerApplications", dealerUid), {
    status: "approved",
    rejectionReason: "",
    updatedAt: serverTimestamp(),
  });

  await updateDoc(doc(db, "users", dealerUid), {
    role: "dealer",
    dealerStatus: "approved",
    updatedAt: serverTimestamp(),
  });

  await sendUserNotification({
    userId: dealerUid,
    type: "Order updates",
    title: "Dealer Application Approved",
    message: `${businessName} is now approved for wholesale pricing and bulk ordering.`,
    relatedId: dealerUid,
  });

  await recordAdminActivityLog({
    adminEmail,
    action: "Approved Dealer",
    targetCollection: "dealerApplications",
    details: `${businessName} (${dealerUid})`,
  });
}

export async function rejectDealerApplicationForAdmin(
  dealerUid,
  businessName,
  rejectionReason,
  adminEmail
) {
  const reasonText =
    rejectionReason?.trim() || "Application did not meet dealer requirements.";

  await updateDoc(doc(db, "dealerApplications", dealerUid), {
    status: "rejected",
    rejectionReason: reasonText,
    updatedAt: serverTimestamp(),
  });

  await updateDoc(doc(db, "users", dealerUid), {
    role: "dealer",
    dealerStatus: "rejected",
    updatedAt: serverTimestamp(),
  });

  await sendUserNotification({
    userId: dealerUid,
    type: "Order updates",
    title: "Dealer Application Update",
    message: `Your dealership request for ${businessName} was not approved: ${reasonText}`,
    relatedId: dealerUid,
  });

  await recordAdminActivityLog({
    adminEmail,
    action: "Rejected Dealer",
    targetCollection: "dealerApplications",
    details: `${businessName} (${reasonText})`,
  });
}

export async function createDealerAccountForAdmin({
  dealerName,
  email,
  phone,
  businessName,
  businessAddress,
  password,
  dealerStatus = "approved",
  adminEmail,
}) {
  const normalizedEmail = email.trim().toLowerCase();
  const normalizedName = dealerName.trim();
  const normalizedPhone = phone.trim();
  const normalizedBusinessName = businessName.trim();
  const normalizedAddress = businessAddress.trim();
  const normalizedStatus = dealerStatus === "pending" ? "pending" : "approved";

  if (
    !normalizedName ||
    !normalizedEmail ||
    !normalizedPhone ||
    !normalizedBusinessName ||
    !normalizedAddress
  ) {
    throw new Error("All dealer details are required.");
  }
  if (!password || password.length < 6) {
    throw new Error("Password must be at least 6 characters.");
  }

  const secondaryAuth = getSecondaryAuth();
  const credential = await createUserWithEmailAndPassword(
    secondaryAuth,
    normalizedEmail,
    password
  );
  const createdUser = credential.user;
  const uid = createdUser.uid;

  try {
    await setDoc(doc(db, "users", uid), {
      uid,
      name: normalizedName,
      fullName: normalizedName,
      email: normalizedEmail,
      phone: normalizedPhone,
      businessName: normalizedBusinessName,
      businessAddress: normalizedAddress,
      role: "dealer",
      dealerStatus: normalizedStatus,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    await setDoc(doc(db, "dealerApplications", uid), {
      uid,
      dealerName: normalizedName,
      email: normalizedEmail,
      phone: normalizedPhone,
      businessName: normalizedBusinessName,
      businessAddress: normalizedAddress,
      status: normalizedStatus,
      rejectionReason: "",
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (firestoreError) {
    try {
      await deleteUser(createdUser);
    } catch {
      // Ignore Auth cleanup error if deletion fails.
    }
    throw firestoreError;
  } finally {
    try {
      await signOut(secondaryAuth);
    } catch {
      // Ignore secondary sign-out error.
    }
  }

  await recordAdminActivityLog({
    adminEmail,
    action: "Created Dealer Account",
    targetCollection: "users",
    details: `${normalizedBusinessName} (${normalizedEmail}) -> ${normalizedStatus}`,
  });

  return { uid, email: normalizedEmail, status: normalizedStatus };
}

// ==========================================
// SERVICE DESK
// ==========================================

function mapAdminServiceRequestDoc(s) {
  const d = s.data();
  return {
    id: s.id,
    requestNumber: String(d.requestNumber ?? s.id.slice(0, 8)),
    userId: String(d.userId ?? ""),
    customerName: String(d.customerName ?? ""),
    phone: String(d.phone ?? ""),
    purifierModel: String(d.purifierModel ?? ""),
    serviceType: String(d.serviceType ?? ""),
    preferredDate: String(d.preferredDate ?? ""),
    address: String(d.address ?? ""),
    problemDescription: String(d.problemDescription ?? ""),
    status: String(d.status ?? "Pending"),
    assignedTechnician: String(d.assignedTechnician ?? ""),
    adminRemarks: String(d.adminRemarks ?? ""),
    createdAtMs: toMillis(d.createdAt),
    createdAtLabel: formatDateLabel(d.createdAt),
  };
}

export async function fetchServiceRequestsForAdmin() {
  const snap = await getDocs(collection(db, "services"));
  return snap.docs
    .map(mapAdminServiceRequestDoc)
    .sort((a, b) => b.createdAtMs - a.createdAtMs);
}

/**
 * Subscribes in real time to service requests for Admin Service Desk.
 */
export function subscribeServiceRequests(onUpdate, onError) {
  return onSnapshot(
    collection(db, "services"),
    (snap) => {
      const list = snap.docs
        .map(mapAdminServiceRequestDoc)
        .sort((a, b) => b.createdAtMs - a.createdAtMs);
      onUpdate(list);
    },
    (error) => onError?.(error)
  );
}

export async function updateServiceRequestForAdmin({
  serviceId,
  requestNumber,
  customerUserId,
  status,
  assignedTechnician,
  adminRemarks,
  adminEmail,
}) {
  const serviceRef = doc(db, "services", serviceId);
  const currentSnap = await getDoc(serviceRef);
  if (currentSnap.exists()) {
    const currentData = currentSnap.data();
    const existingStatus = String(currentData.status ?? "").trim();
    const existingTech = String(currentData.assignedTechnician ?? "").trim();
    if (existingStatus === "Assigned" || existingTech.length > 0) {
      throw new Error(
        `Service request ${requestNumber} is already assigned and cannot be edited.`
      );
    }
  }

  await updateDoc(serviceRef, {
    status,
    assignedTechnician: assignedTechnician.trim(),
    adminRemarks: adminRemarks.trim(),
    updatedAt: serverTimestamp(),
  });

  await sendUserNotification({
    userId: customerUserId,
    type: "Service updates",
    title: `Service ${requestNumber} Updated (${status})`,
    message: assignedTechnician.trim()
      ? `Technician ${assignedTechnician.trim()} assigned. ${adminRemarks.trim()}`
      : adminRemarks.trim() || `Your service request status is now ${status}.`,
    relatedId: serviceId,
  });

  await recordAdminActivityLog({
    adminEmail,
    action: "Updated Service Request",
    targetCollection: "services",
    details: `${requestNumber} -> ${status}`,
  });
}

// ==========================================
// CUSTOMER MANAGEMENT
// ==========================================

function buildCustomersFromSnaps(usersSnap, ordersSnap) {
  const ordersByUser = new Map();
  const orderProfileFallback = new Map();

  ordersSnap.forEach((o) => {
    const d = o.data();
    const uid = String(d.userId ?? "");
    const existing = ordersByUser.get(uid) ?? [];
    const createdAtMs = toMillis(d.createdAt);
    existing.push({
      id: o.id,
      orderNumber: String(d.orderNumber ?? o.id.slice(0, 8)),
      status: String(d.status ?? "Pending"),
      totalAmount: Number(d.totalAmount ?? 0),
      createdAtMs,
      createdAtLabel: formatDateLabel(d.createdAt),
    });
    ordersByUser.set(uid, existing);

    if (uid) {
      const addr = d.shippingAddress ?? {};
      const prevFallback = orderProfileFallback.get(uid);
      if (!prevFallback || createdAtMs >= prevFallback.createdAtMs) {
        orderProfileFallback.set(uid, {
          fullName: String(addr.fullName ?? d.customerEmail ?? "Customer"),
          email: String(d.customerEmail ?? ""),
          phone: String(addr.phone ?? ""),
          address: [addr.addressLine, addr.city, addr.state, addr.pincode]
            .filter(Boolean)
            .join(", "),
          createdAtMs,
          createdAtLabel: formatDateLabel(d.createdAt),
        });
      }
    }
  });

  const customerMap = new Map();

  usersSnap.docs.forEach((u) => {
    const d = u.data();
    const normalizedRole = String(d.role ?? "customer")
      .trim()
      .toLowerCase();
    if (normalizedRole === "admin" || normalizedRole === "dealer") {
      return;
    }

    const userOrders = (ordersByUser.get(u.id) ?? []).sort(
      (a, b) => b.createdAtMs - a.createdAtMs
    );
    const fallback = orderProfileFallback.get(u.id);
    const savedAddress = [d.addressLine, d.city, d.state, d.pincode]
      .filter(Boolean)
      .join(", ");

    customerMap.set(u.id, {
      uid: u.id,
      fullName: String(d.fullName ?? d.name ?? fallback?.fullName ?? "Customer"),
      email: String(d.email ?? fallback?.email ?? ""),
      phone: String(d.phone ?? fallback?.phone ?? ""),
      address: savedAddress || fallback?.address || "",
      createdAtLabel: formatDateLabel(d.createdAt),
      orderCount: userOrders.length,
      totalSpent: userOrders.reduce((sum, item) => sum + item.totalAmount, 0),
      orders: userOrders,
    });
  });

  // Also include customers who placed orders even if their users/{uid} doc is missing.
  orderProfileFallback.forEach((fallback, uid) => {
    if (customerMap.has(uid)) return;
    const userOrders = (ordersByUser.get(uid) ?? []).sort(
      (a, b) => b.createdAtMs - a.createdAtMs
    );
    customerMap.set(uid, {
      uid,
      fullName: fallback.fullName,
      email: fallback.email,
      phone: fallback.phone,
      address: fallback.address,
      createdAtLabel: fallback.createdAtLabel,
      orderCount: userOrders.length,
      totalSpent: userOrders.reduce((sum, item) => sum + item.totalAmount, 0),
      orders: userOrders,
    });
  });

  return Array.from(customerMap.values()).sort(
    (a, b) => b.orderCount - a.orderCount || a.fullName.localeCompare(b.fullName)
  );
}

export async function fetchCustomersForAdmin() {
  const [usersSnap, ordersSnap] = await Promise.all([
    getDocs(collection(db, "users")),
    getDocs(collection(db, "orders")),
  ]);

  return buildCustomersFromSnaps(usersSnap, ordersSnap);
}

/**
 * Subscribes in real time to users and customer orders for Admin Customer Directory.
 */
export function subscribeCustomersForAdmin(onUpdate, onError) {
  let usersSnap = null;
  let ordersSnap = null;

  const emitIfReady = () => {
    if (usersSnap && ordersSnap) {
      onUpdate(buildCustomersFromSnaps(usersSnap, ordersSnap));
    }
  };

  const unsubUsers = onSnapshot(
    collection(db, "users"),
    (snap) => {
      usersSnap = snap;
      emitIfReady();
    },
    (error) => onError?.(error)
  );

  const unsubOrders = onSnapshot(
    collection(db, "orders"),
    (snap) => {
      ordersSnap = snap;
      emitIfReady();
    },
    (error) => onError?.(error)
  );

  return () => {
    unsubUsers();
    unsubOrders();
  };
}
