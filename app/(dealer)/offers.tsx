/**
 * Dealer-Specific Offers Screen
 *
 * Highlights volume discounts and wholesale slab schemes available exclusively
 * to approved AquaPure dealers.
 */

import { Ionicons } from "@expo/vector-icons";
import React from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";

import {
  AnimatedFadeIn,
  useResponsiveLayout,
} from "../../components/aquapure/ResponsiveShell";
import {
  AQUAPURE_COLORS,
  AQUAPURE_RADIUS,
  AQUAPURE_SHADOW,
  AQUAPURE_SPACING,
} from "../../constants/aquapureTheme";

const DEALER_OFFERS = [
  {
    id: "offer-1",
    badge: "VOLUME SLAB",
    title: "Extra 5% Off on 10+ Domestic RO Purifiers",
    description:
      "Applicable on mixed orders of AquaPure Crest Pro, CopperGuard, and Alkaline RO models.",
  },
  {
    id: "offer-2",
    badge: "SPARES PACK",
    title: "Master Carton Filter & Membrane Pricing",
    description:
      "Order 25+ Spun Sediment filters or 80 GPD membranes to unlock free regional freight.",
  },
  {
    id: "offer-3",
    badge: "COMMERCIAL",
    title: "Priority Dispatch on 25 & 50 LPH Commercial Plants",
    description:
      "Dedicated dealer technical support and pre-tested skid assembly within 48 hours.",
  },
];

export default function DealerOffersScreen() {
  const { narrowContainerStyle } = useResponsiveLayout();
  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={[styles.content, narrowContainerStyle]}>
      {DEALER_OFFERS.map((offer, index) => (
        <AnimatedFadeIn key={offer.id} delay={index * 60} style={styles.card}>
          <View style={styles.badge}>
            <Ionicons name="pricetag" size={13} color={AQUAPURE_COLORS.primaryDark} />
            <Text style={styles.badgeText}>{offer.badge}</Text>
          </View>
          <Text style={styles.title}>{offer.title}</Text>
          <Text style={styles.description}>{offer.description}</Text>
        </AnimatedFadeIn>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: AQUAPURE_COLORS.background,
  },
  content: {
    padding: AQUAPURE_SPACING.lg,
  },
  card: {
    backgroundColor: AQUAPURE_COLORS.secondary,
    borderRadius: AQUAPURE_RADIUS.lg,
    padding: AQUAPURE_SPACING.lg,
    marginBottom: AQUAPURE_SPACING.md,
    borderWidth: 1,
    borderColor: AQUAPURE_COLORS.border,
    ...AQUAPURE_SHADOW,
  },
  badge: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: 5,
    backgroundColor: AQUAPURE_COLORS.primaryLight,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: AQUAPURE_RADIUS.full,
    marginBottom: AQUAPURE_SPACING.sm,
  },
  badgeText: {
    fontSize: 10,
    fontWeight: "700",
    color: AQUAPURE_COLORS.primaryDark,
  },
  title: {
    fontSize: 16,
    fontWeight: "700",
    color: AQUAPURE_COLORS.text,
  },
  description: {
    fontSize: 13,
    color: AQUAPURE_COLORS.textMuted,
    marginTop: 6,
    lineHeight: 19,
  },
});
