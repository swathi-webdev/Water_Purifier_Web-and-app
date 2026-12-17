/**
 * Bottom Tab Navigation Layout
 *
 * Defines the 5 main customer tabs: Home, Categories, Cart, Orders, and Profile.
 * Uses Android/iOS safe area bottom insets so the tab bar always sits cleanly
 * above system navigation buttons (such as Android 3-button or gesture navigation).
 */

import { Ionicons } from "@expo/vector-icons";
import { Tabs } from "expo-router";
import React from "react";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AQUAPURE_COLORS } from "../../constants/aquapureTheme";
import { useCart } from "../../context/CartContext";

export default function CustomerTabLayout() {
  const { cartTotalItemCount } = useCart();
  const safeAreaInsets = useSafeAreaInsets();

  // Keep the tab bar clear of Android 3-button / gesture navigation bars,
  // while preserving a clean 8px bottom cushion on devices without bottom insets.
  const bottomSafePadding = Math.max(safeAreaInsets.bottom, 8);
  const tabBarContentHeight = 58;

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: AQUAPURE_COLORS.primary,
        tabBarInactiveTintColor: AQUAPURE_COLORS.textMuted,
        tabBarHideOnKeyboard: true,
        tabBarAllowFontScaling: false,
        tabBarStyle: {
          backgroundColor: AQUAPURE_COLORS.secondary,
          borderTopColor: AQUAPURE_COLORS.border,
          borderTopWidth: 1,
          height: tabBarContentHeight + bottomSafePadding,
          paddingBottom: bottomSafePadding,
          paddingTop: 6,
          elevation: 8,
        },
        tabBarItemStyle: {
          paddingHorizontal: 2,
        },
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: "600",
          marginBottom: 2,
        },
      }}>
      <Tabs.Screen
        name="index"
        options={{
          title: "Home",
          tabBarIcon: ({ focused }) => (
            <Ionicons
              name={focused ? "home" : "home-outline"}
              size={22}
              color={focused ? AQUAPURE_COLORS.primary : AQUAPURE_COLORS.textMuted}
            />
          ),
        }}
      />

      <Tabs.Screen
        name="categories"
        options={{
          title: "Categories",
          tabBarIcon: ({ focused }) => (
            <Ionicons
              name={focused ? "grid" : "grid-outline"}
              size={22}
              color={focused ? AQUAPURE_COLORS.primary : AQUAPURE_COLORS.textMuted}
            />
          ),
        }}
      />

      <Tabs.Screen
        name="cart"
        options={{
          title: "Cart",
          tabBarBadge: cartTotalItemCount > 0 ? cartTotalItemCount : undefined,
          tabBarBadgeStyle: {
            backgroundColor: AQUAPURE_COLORS.accent,
            color: AQUAPURE_COLORS.secondary,
            fontSize: 10,
            fontWeight: "700",
          },
          tabBarIcon: ({ focused }) => (
            <Ionicons
              name={focused ? "cart" : "cart-outline"}
              size={22}
              color={focused ? AQUAPURE_COLORS.primary : AQUAPURE_COLORS.textMuted}
            />
          ),
        }}
      />

      <Tabs.Screen
        name="orders"
        options={{
          title: "Orders",
          tabBarIcon: ({ focused }) => (
            <Ionicons
              name={focused ? "receipt" : "receipt-outline"}
              size={22}
              color={focused ? AQUAPURE_COLORS.primary : AQUAPURE_COLORS.textMuted}
            />
          ),
        }}
      />

      <Tabs.Screen
        name="profile"
        options={{
          title: "Profile",
          tabBarIcon: ({ focused }) => (
            <Ionicons
              name={focused ? "person" : "person-outline"}
              size={22}
              color={focused ? AQUAPURE_COLORS.primary : AQUAPURE_COLORS.textMuted}
            />
          ),
        }}
      />
    </Tabs>
  );
}
