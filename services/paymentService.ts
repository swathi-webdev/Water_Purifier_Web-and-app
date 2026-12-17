/**
 * Razorpay Test Mode Payment Client Service (Stage 7)
 *
 * Communicates strictly with the trusted AquaPure Node/Express payment backend.
 * Never holds or sends Razorpay secret keys from the mobile app.
 */

const PAYMENT_BACKEND_BASE_URL = (
  process.env.EXPO_PUBLIC_PAYMENT_API_URL || ""
)
  .trim()
  .replace(/\/+$/, "");

export interface StartRazorpayCheckoutRequest {
  aquapureOrderId: string;
  orderNumber: string;
  amountInInr: number;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
}

export interface StartRazorpayCheckoutResponse {
  razorpayOrderId: string;
  amount: number;
  currency: string;
  keyId: string;
  checkoutUrl: string;
}

export interface RazorpayPaymentStatusResponse {
  verified: boolean;
  paymentStatus: string;
  razorpayOrderId?: string;
  razorpayPaymentId?: string;
}

/**
 * Checks whether the mobile app has a non-placeholder backend URL configured.
 */
export function isRazorpayBackendConfigured(): boolean {
  return Boolean(
    PAYMENT_BACKEND_BASE_URL &&
      !PAYMENT_BACKEND_BASE_URL.includes("YOUR_PC_LAN_IP") &&
      (PAYMENT_BACKEND_BASE_URL.startsWith("http://") ||
        PAYMENT_BACKEND_BASE_URL.startsWith("https://"))
  );
}

/**
 * Builds a clear user-friendly configuration error when backend URL is missing.
 */
function ensureBackendBaseUrl(): string {
  if (!isRazorpayBackendConfigured()) {
    throw new Error(
      "Razorpay payment server is not configured yet. Start backend/server.js and set EXPO_PUBLIC_PAYMENT_API_URL in .env."
    );
  }
  return PAYMENT_BACKEND_BASE_URL;
}

/**
 * Requests the trusted backend to create a Razorpay order and returns
 * the hosted Razorpay Test Checkout URL for Expo Go's system browser.
 */
export async function startRazorpayTestCheckout(
  payload: StartRazorpayCheckoutRequest
): Promise<StartRazorpayCheckoutResponse> {
  const baseUrl = ensureBackendBaseUrl();

  const response = await fetch(`${baseUrl}/api/payments/create-order`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });

  const data = (await response.json()) as {
    razorpayOrderId?: string;
    amount?: number;
    currency?: string;
    keyId?: string;
    error?: string;
  };

  if (!response.ok || !data.razorpayOrderId || !data.keyId) {
    throw new Error(
      data.error || "Unable to create Razorpay Test order on payment server."
    );
  }

  const queryParams = new URLSearchParams({
    keyId: data.keyId,
    razorpayOrderId: data.razorpayOrderId,
    amount: String(data.amount ?? Math.round(payload.amountInInr * 100)),
    orderNumber: payload.orderNumber,
    aquapureOrderId: payload.aquapureOrderId,
    name: payload.customerName,
    email: payload.customerEmail,
    phone: payload.customerPhone,
  });

  return {
    razorpayOrderId: data.razorpayOrderId,
    amount: Number(data.amount ?? 0),
    currency: String(data.currency || "INR"),
    keyId: data.keyId,
    checkoutUrl: `${baseUrl}/api/payments/checkout-page?${queryParams.toString()}`,
  };
}

/**
 * Checks whether a Razorpay order was verified by HMAC-SHA256 on the backend.
 */
export async function fetchRazorpayPaymentStatus(
  aquapureOrderId: string
): Promise<RazorpayPaymentStatusResponse> {
  const baseUrl = ensureBackendBaseUrl();

  const response = await fetch(
    `${baseUrl}/api/payments/status/${encodeURIComponent(aquapureOrderId)}`,
    {
      method: "GET",
      headers: {
        Accept: "application/json",
      },
    }
  );

  const data = (await response.json()) as Partial<RazorpayPaymentStatusResponse> & {
    error?: string;
  };

  if (!response.ok) {
    throw new Error(
      data.error || "Unable to check payment verification status from backend."
    );
  }

  return {
    verified: Boolean(data.verified),
    paymentStatus: String(data.paymentStatus || "Pending"),
    razorpayOrderId: data.razorpayOrderId,
    razorpayPaymentId: data.razorpayPaymentId,
  };
}
