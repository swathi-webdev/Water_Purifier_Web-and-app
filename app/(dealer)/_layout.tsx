/**
 * Dealer Flow Stack Layout
 *
 * Groups Dealer Pending, Dealer Rejected, the Dealer Portal Tabs,
 * Dealer Offers, and Dealer Notifications separately from Customer screens.
 */

import { Stack } from "expo-router";
import React from "react";

import { AQUAPURE_COLORS } from "../../constants/aquapureTheme";

export const unstable_settings = {
  anchor: "portal",
};

export default function DealerLayout() {
  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: AQUAPURE_COLORS.primaryDark },
        headerTintColor: AQUAPURE_COLORS.secondary,
        headerTitleStyle: { fontWeight: "700", color: AQUAPURE_COLORS.secondary },
        contentStyle: { backgroundColor: AQUAPURE_COLORS.background },
      }}>
      <Stack.Screen name="portal" options={{ headerShown: false }} />
      <Stack.Screen
        name="pending"
        options={{ title: "Application Status", headerBackVisible: false }}
      />
      <Stack.Screen
        name="rejected"
        options={{ title: "Application Status", headerBackVisible: false }}
      />
      <Stack.Screen name="offers" options={{ title: "Dealer Offers" }} />
      <Stack.Screen name="notifications" options={{ title: "Dealer Notifications" }} />
    </Stack>
  );
}
