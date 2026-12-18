/**
 * Dealer Portal Tab Navigation Layout
 *
 * Completely separate navigation structure for Approved Dealers:
 * Dashboard, Wholesale Catalog & Bulk Order, Bulk Orders History, and Business Profile.
 * Enforces strict role and approval checks so customers or unapproved dealers cannot enter.
 */

import { Ionicons } from "@expo/vector-icons";
import { Tabs } from "expo-router";
import React from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AQUAPURE_COLORS } from "../../../constants/aquapureTheme";
import { useAuth } from "../../../context/AuthContext";

export default function DealerPortalTabLayout() {
  const { isAuthenticated, isAuthLoading, userProfile } = useAuth();
  const safeAreaInsets = useSafeAreaInsets();

  // Do not render dealer tabs for guests, customers, or unapproved dealers.
  // RoleBasedNavigationGuard in app/_layout.tsx performs the single redirect,
  // avoiding Expo Router <Redirect> focus-effect loops inside RoutingQueueDrainer.
  if (
    isAuthLoading ||
    !isAuthenticated ||
    userProfile?.role !== "dealer" ||
    userProfile.dealerStatus !== "approved"
  ) {
    return (
      <View style={styles.transitionLoading}>
        <ActivityIndicator size="large" color={AQUAPURE_COLORS.primaryDark} />
      </View>
    );
  }

  const bottomSafePadding = Math.max(safeAreaInsets.bottom, 8);
  const tabBarContentHeight = 58;

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: AQUAPURE_COLORS.primaryDark,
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
          title: "Dashboard",
          tabBarIcon: ({ focused }) => (
            <Ionicons
              name={focused ? "stats-chart" : "stats-chart-outline"}
              size={22}
              color={
                focused ? AQUAPURE_COLORS.primaryDark : AQUAPURE_COLORS.textMuted
              }
            />
          ),
        }}
      />

      <Tabs.Screen
        name="wholesale"
        options={{
          title: "Wholesale",
          tabBarIcon: ({ focused }) => (
            <Ionicons
              name={focused ? "cube" : "cube-outline"}
              size={22}
              color={
                focused ? AQUAPURE_COLORS.primaryDark : AQUAPURE_COLORS.textMuted
              }
            />
          ),
        }}
      />

      <Tabs.Screen
        name="bulk-orders"
        options={{
          title: "Bulk Orders",
          tabBarIcon: ({ focused }) => (
            <Ionicons
              name={focused ? "layers" : "layers-outline"}
              size={22}
              color={
                focused ? AQUAPURE_COLORS.primaryDark : AQUAPURE_COLORS.textMuted
              }
            />
          ),
        }}
      />

      <Tabs.Screen
        name="business"
        options={{
          title: "Business",
          tabBarIcon: ({ focused }) => (
            <Ionicons
              name={focused ? "business" : "business-outline"}
              size={22}
              color={
                focused ? AQUAPURE_COLORS.primaryDark : AQUAPURE_COLORS.textMuted
              }
            />
          ),
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  transitionLoading: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: AQUAPURE_COLORS.background,
  },
});
