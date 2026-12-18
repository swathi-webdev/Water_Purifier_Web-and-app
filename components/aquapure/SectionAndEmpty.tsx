/**
 * Section Header & Empty State Reusable Components
 */

import { Ionicons } from "@expo/vector-icons";
import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import {
  AQUAPURE_COLORS,
  AQUAPURE_RADIUS,
  AQUAPURE_SPACING,
} from "../../constants/aquapureTheme";
import { AnimatedButton, AnimatedFadeIn } from "./ResponsiveShell";

interface SectionHeaderProps {
  title: string;
  actionLabel?: string;
  onPressAction?: () => void;
}

export function SectionHeader({
  title,
  actionLabel,
  onPressAction,
}: SectionHeaderProps) {
  return (
    <View style={styles.sectionHeaderRow}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {actionLabel && onPressAction ? (
        <Pressable onPress={onPressAction}>
          <Text style={styles.actionText}>{actionLabel}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

interface EmptyStateProps {
  iconName?: keyof typeof Ionicons.glyphMap;
  title: string;
  message: string;
  buttonLabel?: string;
  onPressButton?: () => void;
}

export function EmptyState({
  iconName = "water-outline",
  title,
  message,
  buttonLabel,
  onPressButton,
}: EmptyStateProps) {
  return (
    <AnimatedFadeIn style={styles.emptyCard}>
      <View style={styles.emptyIconCircle}>
        <Ionicons name={iconName} size={34} color={AQUAPURE_COLORS.primary} />
      </View>
      <Text style={styles.emptyTitle}>{title}</Text>
      <Text style={styles.emptyMessage}>{message}</Text>
      {buttonLabel && onPressButton ? (
        <AnimatedButton
          title={buttonLabel}
          variant="primary"
          onPress={onPressButton}
          style={styles.emptyButton}
        />
      ) : null}
    </AnimatedFadeIn>
  );
}

const styles = StyleSheet.create({
  sectionHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: AQUAPURE_SPACING.sm,
    marginBottom: AQUAPURE_SPACING.md,
  },
  sectionTitle: {
    flex: 1,
    minWidth: 0,
    fontSize: 18,
    fontWeight: "700",
    color: AQUAPURE_COLORS.text,
  },
  actionText: {
    flexShrink: 0,
    fontSize: 13,
    fontWeight: "600",
    color: AQUAPURE_COLORS.primary,
  },
  emptyCard: {
    backgroundColor: AQUAPURE_COLORS.secondary,
    borderRadius: AQUAPURE_RADIUS.lg,
    padding: AQUAPURE_SPACING.xxl,
    alignItems: "center",
    borderWidth: 1,
    borderColor: AQUAPURE_COLORS.border,
  },
  emptyIconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: AQUAPURE_COLORS.primaryLight,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: AQUAPURE_SPACING.md,
  },
  emptyTitle: {
    fontSize: 17,
    fontWeight: "700",
    color: AQUAPURE_COLORS.text,
    textAlign: "center",
  },
  emptyMessage: {
    fontSize: 13,
    color: AQUAPURE_COLORS.textMuted,
    textAlign: "center",
    marginTop: 6,
    lineHeight: 19,
  },
  emptyButton: {
    marginTop: AQUAPURE_SPACING.lg,
    borderRadius: AQUAPURE_RADIUS.full,
    paddingHorizontal: AQUAPURE_SPACING.xl,
  },
});
