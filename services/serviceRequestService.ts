/**
 * Firestore Service Booking Service
 *
 * Handles submitting customer water purifier service requests (Installation,
 * General servicing, Filter replacement, Repair, Maintenance) to the
 * Cloud Firestore `services` collection and fetching customer request history.
 */

import {
  addDoc,
  collection,
  getDocs,
  query,
  serverTimestamp,
  where,
} from "firebase/firestore";

import { ensureFirebaseConfigured, logFirebaseOperationError } from "./authService";
import { auth, db } from "./firebaseConfig";
import { createUserNotificationInFirestore } from "./notificationService";

export type ServiceBookingStatus =
  | "Pending"
  | "Approved"
  | "Assigned"
  | "In Progress"
  | "Completed"
  | "Rejected"
  | "Cancelled";

export interface SubmitServiceRequestInput {
  userId: string;
  customerEmail: string;
  customerName: string;
  phone: string;
  productId?: string;
  purifierModel: string;
  serviceType: string;
  preferredDate: string;
  address: string;
  problemDescription: string;
}

export interface ServiceRequestRecord {
  id: string;
  requestNumber: string;
  userId: string;
  customerName: string;
  phone: string;
  productId?: string;
  purifierModel: string;
  serviceType: string;
  preferredDate: string;
  address: string;
  problemDescription: string;
  status: ServiceBookingStatus;
  assignedTechnician?: string;
  adminRemarks?: string;
  createdAtMs: number;
  createdAtLabel: string;
}

function normalizeServiceStatus(rawStatus: unknown): ServiceBookingStatus {
  const value = String(rawStatus ?? "Pending");
  const validStatuses: ServiceBookingStatus[] = [
    "Pending",
    "Approved",
    "Assigned",
    "In Progress",
    "Completed",
    "Rejected",
    "Cancelled",
  ];
  return validStatuses.includes(value as ServiceBookingStatus)
    ? (value as ServiceBookingStatus)
    : "Pending";
}

function formatServiceDate(rawValue: unknown): { ms: number; label: string } {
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

function mapFirestoreServiceRequest(
  documentId: string,
  data: Record<string, unknown>
): ServiceRequestRecord {
  const timeInfo = formatServiceDate(data.createdAt);

  return {
    id: documentId,
    requestNumber: String(
      data.requestNumber ?? `SRV-${documentId.slice(0, 6).toUpperCase()}`
    ),
    userId: String(data.userId ?? ""),
    customerName: String(data.customerName ?? ""),
    phone: String(data.phone ?? ""),
    productId: data.productId ? String(data.productId) : undefined,
    purifierModel: String(data.purifierModel ?? ""),
    serviceType: String(data.serviceType ?? "General servicing"),
    preferredDate: String(data.preferredDate ?? ""),
    address: String(data.address ?? ""),
    problemDescription: String(data.problemDescription ?? ""),
    status: normalizeServiceStatus(data.status),
    assignedTechnician: data.assignedTechnician
      ? String(data.assignedTechnician)
      : undefined,
    adminRemarks: data.adminRemarks ? String(data.adminRemarks) : undefined,
    createdAtMs: timeInfo.ms,
    createdAtLabel: timeInfo.label,
  };
}

/**
 * Submits a new service booking request into Firestore `services` and logs a
 * confirmation notification for the customer.
 */
export async function submitServiceRequestToFirestore(
  input: SubmitServiceRequestInput
): Promise<ServiceRequestRecord> {
  ensureFirebaseConfigured();

  if (!auth.currentUser || auth.currentUser.uid !== input.userId) {
    throw new Error("Please sign in again before booking a service.");
  }

  const requestNumber = `SRV-${new Date().getFullYear()}-${String(
    Date.now()
  ).slice(-6)}`;

  const serviceDoc = {
    requestNumber,
    userId: input.userId,
    customerEmail: input.customerEmail.trim().toLowerCase(),
    customerName: input.customerName.trim(),
    phone: input.phone.trim(),
    productId: input.productId?.trim() || "",
    purifierModel: input.purifierModel.trim(),
    serviceType: input.serviceType,
    preferredDate: input.preferredDate.trim(),
    address: input.address.trim(),
    problemDescription: input.problemDescription.trim(),
    status: "Pending" as const,
    assignedTechnician: "",
    adminRemarks: "",
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    const createdRef = await addDoc(collection(db, "services"), serviceDoc);
    console.log(
      `[AquaPure Service] Submitted ${requestNumber} (docId=${createdRef.id})`
    );

    await createUserNotificationInFirestore({
      userId: input.userId,
      type: "Service updates",
      title: `Service Request ${requestNumber} Received`,
      message: `${input.serviceType} scheduled request for ${input.purifierModel.trim()} on ${input.preferredDate.trim()}.`,
      relatedId: createdRef.id,
    });

    return {
      id: createdRef.id,
      requestNumber,
      userId: serviceDoc.userId,
      customerName: serviceDoc.customerName,
      phone: serviceDoc.phone,
      productId: serviceDoc.productId || undefined,
      purifierModel: serviceDoc.purifierModel,
      serviceType: serviceDoc.serviceType,
      preferredDate: serviceDoc.preferredDate,
      address: serviceDoc.address,
      problemDescription: serviceDoc.problemDescription,
      status: "Pending",
      createdAtMs: Date.now(),
      createdAtLabel: new Date().toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      }),
    };
  } catch (error) {
    logFirebaseOperationError("Submit Service Request", error);
    throw error;
  }
}

/**
 * Fetches all service requests submitted by the signed-in customer.
 */
export async function fetchCustomerServiceRequests(
  userId: string
): Promise<ServiceRequestRecord[]> {
  ensureFirebaseConfigured();

  try {
    const serviceQuery = query(
      collection(db, "services"),
      where("userId", "==", userId)
    );
    const snapshot = await getDocs(serviceQuery);

    const requests = snapshot.docs.map((serviceDoc) =>
      mapFirestoreServiceRequest(
        serviceDoc.id,
        serviceDoc.data() as Record<string, unknown>
      )
    );

    return requests.sort((a, b) => b.createdAtMs - a.createdAtMs);
  } catch (error) {
    logFirebaseOperationError("Fetch Customer Service Requests", error);
    throw error;
  }
}
