/**
 * AquaPure Application Theme
 *
 * Centralizes all brand colors, spacing, corner radius, and card shadow styles
 * so every screen in the customer app uses a consistent teal and white design.
 */

export const AQUAPURE_COLORS = {
  // Core AquaPure brand colors
  primary: "#087E8B",
  primaryDark: "#065F69",
  primaryLight: "#E6F4F5",
  secondary: "#FFFFFF",
  background: "#F5F8FA",
  text: "#1F2937",
  accent: "#18A6A6",

  // Supporting UI colors
  textMuted: "#6B7280",
  textLight: "#9CA3AF",
  border: "#E5E7EB",
  cardBackground: "#FFFFFF",

  // Status feedback colors
  success: "#10B981",
  successBackground: "#ECFDF5",
  warning: "#F59E0B",
  warningBackground: "#FFFBEB",
  danger: "#EF4444",
  dangerBackground: "#FEF2F2",
  info: "#0284C7",
  infoBackground: "#F0F9FF",
} as const;

export const AQUAPURE_SPACING = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
} as const;

export const AQUAPURE_RADIUS = {
  sm: 8,
  md: 12,
  lg: 16,
  full: 999,
} as const;

export const AQUAPURE_SHADOW = {
  shadowColor: "#0F172A",
  shadowOffset: { width: 0, height: 2 },
  shadowOpacity: 0.06,
  shadowRadius: 8,
  elevation: 2,
} as const;

export const AQUAPURE_BUTTONS = {
  primary: {
    backgroundColor: AQUAPURE_COLORS.primary,
    borderRadius: AQUAPURE_RADIUS.md,
    minHeight: 48,
    paddingHorizontal: AQUAPURE_SPACING.lg,
    alignItems: "center" as const,
    justifyContent: "center" as const,
    flexDirection: "row" as const,
    gap: 8,
  },
  primaryText: {
    color: AQUAPURE_COLORS.secondary,
    fontSize: 15,
    fontWeight: "700" as const,
  },
  secondary: {
    backgroundColor: AQUAPURE_COLORS.primaryLight,
    borderWidth: 1,
    borderColor: AQUAPURE_COLORS.primary,
    borderRadius: AQUAPURE_RADIUS.md,
    minHeight: 46,
    paddingHorizontal: AQUAPURE_SPACING.lg,
    alignItems: "center" as const,
    justifyContent: "center" as const,
    flexDirection: "row" as const,
    gap: 8,
  },
  secondaryText: {
    color: AQUAPURE_COLORS.primary,
    fontSize: 14,
    fontWeight: "700" as const,
  },
} as const;
