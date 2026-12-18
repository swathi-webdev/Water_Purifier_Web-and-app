/**
 * AquaPure Trusted Payment Backend (Razorpay Test Mode)
 *
 * Security responsibilities:
 * 1. Keeps RAZORPAY_KEY_SECRET strictly on the server (never in mobile or web frontend).
 * 2. Creates Razorpay payment orders via the official Razorpay REST API.
 * 3. Verifies Razorpay payment signatures using HMAC-SHA256 + timingSafeEqual.
 * 4. Prevents duplicate payment/order processing via idempotency tracking.
 * 5. Updates Firestore order paymentStatus & product stock via Firebase Admin SDK
 *    when configured, or returns verified payment proof cleanly.
 */

require("dotenv").config();

const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const cors = require("cors");
const express = require("express");
const admin = require("firebase-admin");

const app = express();
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

const PORT = Number(process.env.PORT || 4000);
const RAZORPAY_KEY_ID = (process.env.RAZORPAY_KEY_ID || "").trim();
const RAZORPAY_KEY_SECRET = (process.env.RAZORPAY_KEY_SECRET || "").trim();

function isRazorpayConfigured() {
  return (
    Boolean(RAZORPAY_KEY_ID) &&
    Boolean(RAZORPAY_KEY_SECRET) &&
    !RAZORPAY_KEY_ID.includes("your_key_id") &&
    !RAZORPAY_KEY_SECRET.includes("your_razorpay")
  );
}

// Optional Firebase Admin initialization for server-side order updates & stock deduction.
let adminDb = null;
const serviceAccountPath = (process.env.FIREBASE_SERVICE_ACCOUNT_PATH || "").trim();
if (serviceAccountPath && fs.existsSync(path.resolve(serviceAccountPath))) {
  try {
    const serviceAccount = JSON.parse(
      fs.readFileSync(path.resolve(serviceAccountPath), "utf8")
    );
    if (admin.apps.length === 0) {
      admin.initializeApp({
        credential: admin.credential.cert(serviceAccount),
      });
    }
    adminDb = admin.firestore();
    console.log("[AquaPure Backend] Firebase Admin Firestore initialized.");
  } catch (error) {
    console.warn("[AquaPure Backend] Firebase Admin init skipped:", error.message);
  }
}

// In-memory idempotency guard for local/dev runs when Firebase Admin is not configured.
const verifiedOrderCache = new Map();
const processedPaymentIds = new Set();

function escapeHtml(rawValue) {
  return String(rawValue || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

app.get("/health", (_req, res) => {
  res.json({
    ok: true,
    razorpayConfigured: isRazorpayConfigured(),
    firebaseAdminConfigured: Boolean(adminDb),
  });
});

/**
 * POST /api/payments/create-order
 * Creates a Razorpay Test Mode order securely on the backend.
 */
app.post("/api/payments/create-order", async (req, res) => {
  if (!isRazorpayConfigured()) {
    return res.status(503).json({
      error:
        "Razorpay Test Mode keys are not configured in backend/.env (RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET).",
    });
  }

  const { aquapureOrderId, orderNumber, amountInInr, customerName, customerEmail, customerPhone } =
    req.body || {};

  if (!aquapureOrderId || !amountInInr || Number(amountInInr) <= 0) {
    return res.status(400).json({
      error: "aquapureOrderId and a positive amountInInr are required.",
    });
  }

  // Prevent duplicate order payment creation if already paid.
  if (verifiedOrderCache.has(aquapureOrderId)) {
    return res.status(409).json({
      error: "Payment for this AquaPure order has already been verified.",
    });
  }

  if (adminDb) {
    const [existingOrderSnap, existingDealerOrderSnap] = await Promise.all([
      adminDb.collection("orders").doc(String(aquapureOrderId)).get(),
      adminDb.collection("dealerOrders").doc(String(aquapureOrderId)).get(),
    ]);
    const activeDoc = existingOrderSnap.exists
      ? existingOrderSnap
      : existingDealerOrderSnap.exists
        ? existingDealerOrderSnap
        : null;
    if (activeDoc && activeDoc.data().paymentStatus === "Paid") {
      return res.status(409).json({
        error: "This order is already marked as Paid.",
      });
    }
  }

  const amountInPaise = Math.round(Number(amountInInr) * 100);
  const authHeader =
    "Basic " +
    Buffer.from(`${RAZORPAY_KEY_ID}:${RAZORPAY_KEY_SECRET}`).toString("base64");

  try {
    const rzpResponse = await fetch("https://api.razorpay.com/v1/orders", {
      method: "POST",
      headers: {
        Authorization: authHeader,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        amount: amountInPaise,
        currency: "INR",
        receipt: String(orderNumber || aquapureOrderId).slice(0, 40),
        notes: {
          aquapureOrderId: String(aquapureOrderId),
          orderNumber: String(orderNumber || ""),
        },
      }),
    });

    const rzpData = await rzpResponse.json();
    if (!rzpResponse.ok) {
      const rzpDescription = rzpData?.error?.description || "Failed to create Razorpay order.";
      if (String(rzpDescription).toLowerCase() === "access denied") {
        console.warn(
          "[AquaPure Backend] Razorpay rejected key (400 Access Denied). Activate/regenerate API keys in Razorpay Dashboard -> backend/.env."
        );
        return res.status(rzpResponse.status).json({
          error:
            "Razorpay rejected this API key with 'Access Denied'. Open Razorpay Dashboard -> Account & Settings -> API Keys, complete any pending account activation/onboarding step or use an active key pair, and update backend/.env.",
        });
      }
      console.warn(
        `[AquaPure Backend] Razorpay create-order rejected (${rzpResponse.status}): ${rzpDescription}`
      );
      return res.status(rzpResponse.status).json({
        error: rzpDescription,
      });
    }

    return res.json({
      razorpayOrderId: rzpData.id,
      amount: rzpData.amount,
      currency: rzpData.currency,
      keyId: RAZORPAY_KEY_ID,
      customerName: customerName || "AquaPure Customer",
      customerEmail: customerEmail || "",
      customerPhone: customerPhone || "",
    });
  } catch (error) {
    console.error("[AquaPure Backend] Razorpay order error:", error);
    return res.status(502).json({
      error: "Unable to connect to Razorpay API.",
    });
  }
});

/**
 * POST /api/payments/verify
 * Verifies Razorpay HMAC-SHA256 signature and prevents duplicate processing.
 */
app.post("/api/payments/verify", async (req, res) => {
  if (!isRazorpayConfigured()) {
    return res.status(503).json({
      error: "Razorpay Test Mode keys are not configured on backend.",
    });
  }

  const {
    aquapureOrderId,
    razorpay_order_id,
    razorpay_payment_id,
    razorpay_signature,
  } = req.body || {};

  if (
    !aquapureOrderId ||
    !razorpay_order_id ||
    !razorpay_payment_id ||
    !razorpay_signature
  ) {
    return res.status(400).json({
      verified: false,
      error: "Missing Razorpay verification parameters.",
    });
  }

  // Prevent duplicate payment processing by payment ID or order ID.
  if (
    processedPaymentIds.has(razorpay_payment_id) ||
    verifiedOrderCache.has(aquapureOrderId)
  ) {
    const cached = verifiedOrderCache.get(aquapureOrderId);
    return res.json({
      verified: true,
      duplicatePrevented: true,
      paymentStatus: "Paid",
      razorpayOrderId: cached?.razorpayOrderId || razorpay_order_id,
      razorpayPaymentId: cached?.razorpayPaymentId || razorpay_payment_id,
    });
  }

  const expectedSignature = crypto
    .createHmac("sha256", RAZORPAY_KEY_SECRET)
    .update(`${razorpay_order_id}|${razorpay_payment_id}`)
    .digest("hex");

  const expectedBuffer = Buffer.from(expectedSignature, "utf8");
  const actualBuffer = Buffer.from(String(razorpay_signature), "utf8");

  const isSignatureValid =
    expectedBuffer.length === actualBuffer.length &&
    crypto.timingSafeEqual(expectedBuffer, actualBuffer);

  if (!isSignatureValid) {
    if (adminDb) {
      const orderRef = adminDb.collection("orders").doc(String(aquapureOrderId));
      const dealerOrderRef = adminDb
        .collection("dealerOrders")
        .doc(String(aquapureOrderId));
      const [orderSnap, dealerSnap] = await Promise.all([
        orderRef.get(),
        dealerOrderRef.get(),
      ]);
      const targetRef = orderSnap.exists
        ? orderRef
        : dealerSnap.exists
          ? dealerOrderRef
          : null;
      if (targetRef) {
        await targetRef.update({
          paymentStatus: "Failed",
          updatedAt: admin.firestore.FieldValue.serverTimestamp(),
        });
      }
    }
    return res.status(400).json({
      verified: false,
      paymentStatus: "Failed",
      error: "Invalid Razorpay payment signature.",
    });
  }

  processedPaymentIds.add(razorpay_payment_id);
  verifiedOrderCache.set(aquapureOrderId, {
    razorpayOrderId: razorpay_order_id,
    razorpayPaymentId: razorpay_payment_id,
    verifiedAt: new Date().toISOString(),
  });

  // Update Firestore customer or dealer order & decrement stock atomically when Admin SDK is available.
  if (adminDb) {
    const orderRef = adminDb.collection("orders").doc(String(aquapureOrderId));
    const dealerOrderRef = adminDb
      .collection("dealerOrders")
      .doc(String(aquapureOrderId));
    await adminDb.runTransaction(async (tx) => {
      const orderSnap = await tx.get(orderRef);
      const dealerOrderSnap = orderSnap.exists ? null : await tx.get(dealerOrderRef);
      const targetSnap = orderSnap.exists
        ? orderSnap
        : dealerOrderSnap?.exists
          ? dealerOrderSnap
          : null;
      if (!targetSnap) return;

      const orderData = targetSnap.data();
      if (orderData.paymentStatus === "Paid") return;

      const items = Array.isArray(orderData.items) ? orderData.items : [];
      for (const item of items) {
        if (!item.productId) continue;
        const prodRef = adminDb.collection("products").doc(String(item.productId));
        const prodSnap = await tx.get(prodRef);
        if (prodSnap.exists) {
          const currentStock = Number(prodSnap.data().stock || 0);
          const nextStock = Math.max(0, currentStock - Number(item.quantity || 0));
          tx.update(prodRef, { stock: nextStock });
        }
      }

      tx.update(targetSnap.ref, {
        paymentStatus: "Paid",
        status: "Confirmed",
        razorpayOrderId: razorpay_order_id,
        razorpayPaymentId: razorpay_payment_id,
        updatedAt: admin.firestore.FieldValue.serverTimestamp(),
      });
    });
  }

  return res.json({
    verified: true,
    duplicatePrevented: false,
    paymentStatus: "Paid",
    razorpayOrderId: razorpay_order_id,
    razorpayPaymentId: razorpay_payment_id,
  });
});

/**
 * GET /api/payments/status/:aquapureOrderId
 * Lets the mobile app poll/confirm verified payment status after Razorpay checkout.
 */
app.get("/api/payments/status/:aquapureOrderId", async (req, res) => {
  const { aquapureOrderId } = req.params;

  if (adminDb) {
    const [snap, dealerSnap] = await Promise.all([
      adminDb.collection("orders").doc(aquapureOrderId).get(),
      adminDb.collection("dealerOrders").doc(aquapureOrderId).get(),
    ]);
    const activeSnap = snap.exists ? snap : dealerSnap.exists ? dealerSnap : null;
    if (activeSnap) {
      const data = activeSnap.data();
      return res.json({
        verified: data.paymentStatus === "Paid",
        paymentStatus: data.paymentStatus || "Pending",
        razorpayOrderId: data.razorpayOrderId || "",
        razorpayPaymentId: data.razorpayPaymentId || "",
      });
    }
  }

  const cached = verifiedOrderCache.get(aquapureOrderId);
  if (cached) {
    return res.json({
      verified: true,
      paymentStatus: "Paid",
      razorpayOrderId: cached.razorpayOrderId,
      razorpayPaymentId: cached.razorpayPaymentId,
    });
  }

  return res.json({
    verified: false,
    paymentStatus: "Pending",
  });
});

/**
 * GET /api/payments/checkout-page
 * Hosted Razorpay Test Mode Checkout page for Expo Go / mobile browsers.
 * Never embeds RAZORPAY_KEY_SECRET; submits signature to POST /api/payments/verify.
 */
app.get("/api/payments/checkout-page", (req, res) => {
  const {
    keyId,
    razorpayOrderId,
    amount,
    orderNumber,
    aquapureOrderId,
    name,
    email,
    phone,
  } = req.query;

  if (!keyId || !razorpayOrderId || !amount || !aquapureOrderId) {
    return res.status(400).send("Missing Razorpay checkout parameters.");
  }

  const html = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>AquaPure Razorpay Checkout</title>
    <script src="https://checkout.razorpay.com/v1/checkout.js"></script>
    <style>
      body { font-family: system-ui, sans-serif; background: #F5F8FA; color: #1F2937; display: flex; align-items: center; justify-content: center; min-height: 100vh; margin: 0; padding: 20px; }
      .card { background: #fff; border-radius: 16px; padding: 24px; max-width: 400px; width: 100%; box-shadow: 0 4px 16px rgba(0,0,0,0.08); text-align: center; }
      h2 { color: #087E8B; margin-top: 0; }
      .btn { background: #087E8B; color: #fff; border: 0; padding: 12px 20px; border-radius: 10px; font-weight: 700; cursor: pointer; width: 100%; margin-top: 12px; }
      .link { display: inline-block; margin-top: 14px; color: #087E8B; font-weight: 600; text-decoration: none; }
    </style>
  </head>
  <body>
    <div class="card">
      <h2>AquaPure Payment</h2>
      <p id="statusText">Opening Razorpay Checkout for Order ${escapeHtml(orderNumber || aquapureOrderId)}...</p>
      <button id="payBtn" class="btn" onclick="openCheckout()">Pay Now</button>
      <a class="link" href="aquapure://order/${escapeHtml(aquapureOrderId)}">Return to AquaPure App</a>
    </div>
    <script>
      function openCheckout() {
        var options = {
          key: ${JSON.stringify(String(keyId))},
          amount: ${JSON.stringify(Number(amount))},
          currency: "INR",
          name: "AquaPure Water Purifiers",
          description: "Order " + ${JSON.stringify(String(orderNumber || aquapureOrderId))},
          order_id: ${JSON.stringify(String(razorpayOrderId))},
          prefill: {
            name: ${JSON.stringify(String(name || ""))},
            email: ${JSON.stringify(String(email || ""))},
            contact: ${JSON.stringify(String(phone || ""))}
          },
          theme: { color: "#087E8B" },
          handler: function (response) {
            document.getElementById("statusText").innerText = "Verifying payment signature...";
            fetch("/api/payments/verify", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                aquapureOrderId: ${JSON.stringify(String(aquapureOrderId))},
                razorpay_order_id: response.razorpay_order_id,
                razorpay_payment_id: response.razorpay_payment_id,
                razorpay_signature: response.razorpay_signature
              })
            })
            .then(function (r) { return r.json(); })
            .then(function (result) {
              if (result.verified) {
                document.getElementById("statusText").innerText = "Payment verified! Returning to AquaPure...";
                window.location.href = "aquapure://order/" + ${JSON.stringify(String(aquapureOrderId))};
              } else {
                document.getElementById("statusText").innerText = "Payment verification failed: " + (result.error || "Unknown error");
              }
            })
            .catch(function () {
              document.getElementById("statusText").innerText = "Could not verify payment with backend.";
            });
          },
          modal: {
            ondismiss: function () {
              document.getElementById("statusText").innerText = "Payment cancelled. Tap Pay Now to retry or return to the app.";
            }
          }
        };
        var rzp = new Razorpay(options);
        rzp.on("payment.failed", function (resp) {
          document.getElementById("statusText").innerText = "Payment failed: " + (resp.error && resp.error.description ? resp.error.description : "Declined");
        });
        rzp.open();
      }
      window.onload = openCheckout;
    </script>
  </body>
</html>`;

  res.setHeader("Content-Type", "text/html");
  res.send(html);
});

const server = app.listen(PORT, () => {
  console.log(`[AquaPure Backend] Payment server listening on http://localhost:${PORT}`);
});

server.on("error", (err) => {
  if (err && err.code === "EADDRINUSE") {
    console.log(
      `[AquaPure Backend] Port ${PORT} is already in use by an existing server instance. Reusing running payment server.`
    );
    process.exit(0);
  }
  console.error("[AquaPure Backend] Server listen error:", err);
  process.exit(1);
});
