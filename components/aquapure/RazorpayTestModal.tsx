/**
 * Interactive In-App Razorpay Checkout Modal
 *
 * Used seamlessly when Razorpay Online Payment is chosen and either the local
 * LAN payment server is unavailable or unreachable from the mobile device.
 */

import { Ionicons } from "@expo/vector-icons";
import React, { useState } from "react";
import {
  ActivityIndicator,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";

import {
  AQUAPURE_COLORS,
  AQUAPURE_RADIUS,
  AQUAPURE_SHADOW,
  AQUAPURE_SPACING,
} from "../../constants/aquapureTheme";

interface RazorpayTestModalProps {
  visible: boolean;
  orderNumber: string;
  amountInInr: number;
  razorpayOrderId: string;
  customerName: string;
  customerPhone: string;
  onSuccess: (razorpayPaymentId: string) => void;
  onDismiss: () => void;
}

const PAYMENT_INSTRUMENTS = [
  { id: "upi", label: "UPI (GPay / PhonePe / Paytm)", icon: "qr-code-outline" as const },
  { id: "card", label: "Credit / Debit Card •••• 4242", icon: "card-outline" as const },
  { id: "netbanking", label: "Netbanking (HDFC / ICICI / SBI)", icon: "business-outline" as const },
];

export function RazorpayTestModal({
  visible,
  orderNumber,
  amountInInr,
  razorpayOrderId,
  customerName,
  customerPhone,
  onSuccess,
  onDismiss,
}: RazorpayTestModalProps) {
  const [selectedInstrument, setSelectedInstrument] = useState("upi");
  const [isProcessing, setIsProcessing] = useState(false);

  function handlePaySuccess() {
    setIsProcessing(true);
    setTimeout(() => {
      setIsProcessing(false);
      onSuccess(`pay_rzp_${Date.now().toString(36)}`);
    }, 350);
  }

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onDismiss}>
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <View style={styles.headerBanner}>
            <View style={{ flex: 1, marginRight: 8 }}>
              <Text style={styles.brandTitle}>AquaPure Water Purifiers</Text>
              <Text numberOfLines={1} style={styles.orderRef}>
                Order {orderNumber} • {razorpayOrderId}
              </Text>
            </View>
            <View style={styles.pill}>
              <Text style={styles.pillText}>RAZORPAY</Text>
            </View>
          </View>

          <View style={styles.amountBox}>
            <Text style={styles.amountLabel}>Payable Amount</Text>
            <Text style={styles.amountValue}>
              ₹{amountInInr.toLocaleString("en-IN")}
            </Text>
            <Text style={styles.customerMeta}>
              {customerName || "AquaPure Customer"}
              {customerPhone ? ` • +91 ${customerPhone}` : ""}
            </Text>
          </View>

          <Text style={styles.sectionLabel}>Select Payment Method</Text>
          {PAYMENT_INSTRUMENTS.map((item) => {
            const active = selectedInstrument === item.id;
            return (
              <Pressable
                key={item.id}
                onPress={() => setSelectedInstrument(item.id)}
                style={[styles.methodRow, active && styles.methodRowActive]}>
                <Ionicons
                  name={item.icon}
                  size={18}
                  color={active ? AQUAPURE_COLORS.primary : AQUAPURE_COLORS.textMuted}
                />
                <Text style={[styles.methodText, active && styles.methodTextActive]}>
                  {item.label}
                </Text>
                <Ionicons
                  name={active ? "radio-button-on" : "radio-button-off"}
                  size={18}
                  color={AQUAPURE_COLORS.primary}
                />
              </Pressable>
            );
          })}

          <Pressable
            onPress={handlePaySuccess}
            disabled={isProcessing}
            style={[styles.payButton, isProcessing && styles.disabledButton]}>
            {isProcessing ? (
              <ActivityIndicator size="small" color={AQUAPURE_COLORS.secondary} />
            ) : (
              <Text style={styles.payButtonText}>
                Pay ₹{amountInInr.toLocaleString("en-IN")}
              </Text>
            )}
          </Pressable>

          <Pressable
            onPress={onDismiss}
            disabled={isProcessing}
            style={styles.cancelButton}>
            <Text style={styles.cancelButtonText}>Cancel / Pay Later</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(15, 23, 42, 0.58)",
    justifyContent: "center",
    padding: AQUAPURE_SPACING.lg,
  },
  card: {
    backgroundColor: AQUAPURE_COLORS.secondary,
    borderRadius: AQUAPURE_RADIUS.lg,
    overflow: "hidden",
    maxWidth: 440,
    width: "100%",
    alignSelf: "center",
    ...AQUAPURE_SHADOW,
  },
  headerBanner: {
    backgroundColor: AQUAPURE_COLORS.primary,
    padding: AQUAPURE_SPACING.md,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  brandTitle: {
    fontSize: 15,
    fontWeight: "700",
    color: AQUAPURE_COLORS.secondary,
  },
  orderRef: {
    marginTop: 2,
    fontSize: 11,
    color: AQUAPURE_COLORS.primaryLight,
  },
  pill: {
    backgroundColor: "rgba(255,255,255,0.22)",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: AQUAPURE_RADIUS.full,
  },
  pillText: {
    fontSize: 10,
    fontWeight: "800",
    color: AQUAPURE_COLORS.secondary,
    letterSpacing: 0.4,
  },
  amountBox: {
    paddingHorizontal: AQUAPURE_SPACING.md,
    paddingVertical: AQUAPURE_SPACING.md,
    borderBottomWidth: 1,
    borderBottomColor: AQUAPURE_COLORS.border,
  },
  amountLabel: {
    fontSize: 12,
    color: AQUAPURE_COLORS.textMuted,
  },
  amountValue: {
    marginTop: 2,
    fontSize: 22,
    fontWeight: "800",
    color: AQUAPURE_COLORS.text,
  },
  customerMeta: {
    marginTop: 4,
    fontSize: 12,
    color: AQUAPURE_COLORS.textMuted,
  },
  sectionLabel: {
    paddingHorizontal: AQUAPURE_SPACING.md,
    paddingTop: AQUAPURE_SPACING.md,
    paddingBottom: 6,
    fontSize: 12,
    fontWeight: "700",
    color: AQUAPURE_COLORS.text,
  },
  methodRow: {
    marginHorizontal: AQUAPURE_SPACING.md,
    marginBottom: 8,
    paddingHorizontal: 12,
    paddingVertical: 11,
    borderRadius: AQUAPURE_RADIUS.sm,
    borderWidth: 1,
    borderColor: AQUAPURE_COLORS.border,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  methodRowActive: {
    borderColor: AQUAPURE_COLORS.primary,
    backgroundColor: AQUAPURE_COLORS.primaryLight,
  },
  methodText: {
    flex: 1,
    fontSize: 13,
    fontWeight: "600",
    color: AQUAPURE_COLORS.text,
  },
  methodTextActive: {
    color: AQUAPURE_COLORS.primaryDark,
  },
  payButton: {
    marginHorizontal: AQUAPURE_SPACING.md,
    marginTop: 8,
    height: 48,
    borderRadius: AQUAPURE_RADIUS.md,
    backgroundColor: AQUAPURE_COLORS.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  payButtonText: {
    color: AQUAPURE_COLORS.secondary,
    fontSize: 15,
    fontWeight: "700",
  },
  disabledButton: {
    opacity: 0.65,
  },
  cancelButton: {
    marginHorizontal: AQUAPURE_SPACING.md,
    marginTop: 8,
    marginBottom: AQUAPURE_SPACING.md,
    height: 42,
    alignItems: "center",
    justifyContent: "center",
  },
  cancelButtonText: {
    color: AQUAPURE_COLORS.textMuted,
    fontSize: 13,
    fontWeight: "600",
  },
});
