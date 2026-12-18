/**
 * Responsive Layout & Smooth Entrance Animation Helpers
 *
 * Adapts mobile-first screens cleanly for tablet and desktop web browsers
 * while adding lightweight native-driver fade + slide animations.
 */

import { Ionicons } from "@expo/vector-icons";
import React, { useEffect, useRef } from "react";
import {
  ActivityIndicator,
  Animated,
  Easing,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
  type PressableProps,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from "react-native";

import {
  AQUAPURE_BUTTONS,
  AQUAPURE_COLORS,
  AQUAPURE_RADIUS,
  AQUAPURE_SHADOW,
  AQUAPURE_SPACING,
} from "../../constants/aquapureTheme";

const USE_NATIVE_DRIVER = Platform.OS !== "web";

export function useResponsiveLayout() {
  const { width } = useWindowDimensions();
  const isWeb = Platform.OS === "web";
  const isTablet = width >= 720;
  const isDesktop = width >= 1024;
  const isCompactMobile = !isTablet && width < 380;
  const gridColumns = isDesktop ? 3 : isTablet ? 2 : 1;

  // Responsive mobile dimensions that preserve tablet/desktop web geometry untouched.
  const mobileHorizontalPadding = width < 360 ? 12 : AQUAPURE_SPACING.lg;
  const mobileBannerWidth = Math.min(Math.max(width - mobileHorizontalPadding * 2 - 28, 236), 312);
  const mobileHorizontalCardWidth = Math.min(
    Math.max(Math.round((width - mobileHorizontalPadding * 2 - 14) * 0.48), 154),
    202
  );
  const mobileCategoryTileWidth = Math.max(
    74,
    Math.min(92, Math.floor((width - mobileHorizontalPadding * 2 - 30) / 4))
  );

  return {
    width,
    isWeb,
    isTablet,
    isDesktop,
    isCompactMobile,
    gridColumns,
    mobileHorizontalPadding,
    bannerCardWidth: isTablet ? 288 : mobileBannerWidth,
    horizontalCardWidth: isTablet ? 196 : 172,
    categoryTileWidth: isTablet ? 92 : mobileCategoryTileWidth,
    containerStyle: {
      width: "100%" as const,
      maxWidth: 1120,
      alignSelf: "center" as const,
    },
    narrowContainerStyle: {
      width: "100%" as const,
      maxWidth: 760,
      alignSelf: "center" as const,
    },
    authContainerStyle: {
      width: "100%" as const,
      maxWidth: 460,
      alignSelf: "center" as const,
    },
  };
}

export function AnimatedFadeIn({
  children,
  delay = 0,
  duration = 340,
  offsetY = 12,
  style,
}: {
  children: React.ReactNode;
  delay?: number;
  duration?: number;
  offsetY?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const opacity = useRef(new Animated.Value(0)).current;
  const translateY = useRef(new Animated.Value(offsetY)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(opacity, {
        toValue: 1,
        duration,
        delay,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: USE_NATIVE_DRIVER,
      }),
      Animated.timing(translateY, {
        toValue: 0,
        duration,
        delay,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: USE_NATIVE_DRIVER,
      }),
    ]).start();
  }, [opacity, translateY, delay, duration]);

  return (
    <Animated.View
      style={[
        style,
        {
          opacity,
          transform: [{ translateY }],
        },
      ]}>
      {children}
    </Animated.View>
  );
}

/**
 * Pressable wrapper with smooth spring scale feedback for consistent UI/UX.
 */
export function AnimatedPressable({
  children,
  style,
  disabled,
  onPressIn,
  onPressOut,
  ...rest
}: PressableProps & {
  style?: StyleProp<ViewStyle>;
}) {
  const scale = useRef(new Animated.Value(1)).current;

  function animateScale(toValue: number) {
    Animated.spring(scale, {
      toValue,
      friction: 7,
      tension: 140,
      useNativeDriver: USE_NATIVE_DRIVER,
    }).start();
  }

  return (
    <Animated.View style={{ transform: [{ scale }] }}>
      <Pressable
        {...rest}
        disabled={disabled}
        onPressIn={(e) => {
          if (!disabled) animateScale(0.97);
          onPressIn?.(e);
        }}
        onPressOut={(e) => {
          animateScale(1);
          onPressOut?.(e);
        }}
        style={({ pressed }) => [
          style,
          pressed && !disabled && { opacity: 0.9 },
          disabled && { opacity: 0.65 },
        ]}>
        {children}
      </Pressable>
    </Animated.View>
  );
}

/**
 * Standardized AquaPure Primary (`#087E8B` / `#FFFFFF`) or Secondary
 * (`#E6F4F5` / `#087E8B`) animated button.
 */
export function AnimatedButton({
  title,
  variant = "primary",
  loading = false,
  disabled = false,
  onPress,
  style,
  textStyle,
  leftIcon,
}: {
  title: string;
  variant?: "primary" | "secondary";
  loading?: boolean;
  disabled?: boolean;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
  textStyle?: StyleProp<TextStyle>;
  leftIcon?: React.ReactNode;
}) {
  const isPrimary = variant === "primary";
  return (
    <AnimatedPressable
      disabled={disabled || loading}
      onPress={onPress}
      style={[
        isPrimary ? AQUAPURE_BUTTONS.primary : AQUAPURE_BUTTONS.secondary,
        style,
      ]}>
      {loading ? (
        <ActivityIndicator
          color={
            isPrimary ? AQUAPURE_COLORS.secondary : AQUAPURE_COLORS.primary
          }
        />
      ) : (
        <>
          {leftIcon}
          <Text
            numberOfLines={2}
            style={[
              isPrimary
                ? AQUAPURE_BUTTONS.primaryText
                : AQUAPURE_BUTTONS.secondaryText,
              { textAlign: "center", flexShrink: 1 },
              textStyle,
            ]}>
            {title}
          </Text>
        </>
      )}
    </AnimatedPressable>
  );
}

/**
 * Cross-platform centered modal popup for CRUD confirmations & errors
 * (works identically on Android, iOS, and Web without getting clipped behind nav bars).
 */
export function AppPopupModal({
  visible,
  title,
  message,
  variant = "success",
  confirmLabel = "OK",
  cancelLabel,
  onConfirm,
  onClose,
}: {
  visible: boolean;
  title: string;
  message: string;
  variant?: "success" | "error" | "info";
  confirmLabel?: string;
  cancelLabel?: string;
  onConfirm?: () => void;
  onClose: () => void;
}) {
  const isError = variant === "error";
  const iconName: keyof typeof Ionicons.glyphMap =
    variant === "error"
      ? "alert-circle"
      : variant === "info"
        ? "information-circle"
        : "checkmark-circle";

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}>
      <Pressable style={popupStyles.backdrop} onPress={onClose}>
        <Pressable
          style={popupStyles.dialog}
          onPress={(e) => e.stopPropagation()}>
          <View style={popupStyles.headerRow}>
            <View
              style={[
                popupStyles.iconCircle,
                isError
                  ? popupStyles.iconCircleError
                  : popupStyles.iconCircleSuccess,
              ]}>
              <Ionicons
                name={iconName}
                size={24}
                color={isError ? AQUAPURE_COLORS.danger : AQUAPURE_COLORS.primary}
              />
            </View>
            <Text style={popupStyles.title}>{title}</Text>
          </View>

          <Text style={popupStyles.message}>{message}</Text>

          <View style={popupStyles.actionsRow}>
            {cancelLabel ? (
              <View style={popupStyles.actionCol}>
                <AnimatedButton
                  title={cancelLabel}
                  variant="secondary"
                  onPress={onClose}
                />
              </View>
            ) : null}
            <View style={popupStyles.actionCol}>
              <AnimatedButton
                title={confirmLabel}
                variant="primary"
                onPress={() => {
                  if (onConfirm) onConfirm();
                  else onClose();
                }}
              />
            </View>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const popupStyles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(15, 23, 42, 0.48)",
    alignItems: "center",
    justifyContent: "center",
    padding: AQUAPURE_SPACING.xl,
  },
  dialog: {
    width: "100%",
    maxWidth: 400,
    backgroundColor: AQUAPURE_COLORS.secondary,
    borderRadius: AQUAPURE_RADIUS.lg,
    padding: AQUAPURE_SPACING.xl,
    borderWidth: 1,
    borderColor: AQUAPURE_COLORS.border,
    ...AQUAPURE_SHADOW,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: AQUAPURE_SPACING.md,
    marginBottom: AQUAPURE_SPACING.md,
  },
  iconCircle: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: "center",
    justifyContent: "center",
  },
  iconCircleSuccess: {
    backgroundColor: AQUAPURE_COLORS.primaryLight,
  },
  iconCircleError: {
    backgroundColor: AQUAPURE_COLORS.dangerBackground,
  },
  title: {
    flex: 1,
    fontSize: 17,
    fontWeight: "700",
    color: AQUAPURE_COLORS.text,
  },
  message: {
    fontSize: 14,
    color: AQUAPURE_COLORS.textMuted,
    lineHeight: 20,
    marginBottom: AQUAPURE_SPACING.lg,
  },
  actionsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: AQUAPURE_SPACING.md,
    justifyContent: "flex-end",
  },
  actionCol: {
    flex: 1,
    minWidth: 110,
  },
});
