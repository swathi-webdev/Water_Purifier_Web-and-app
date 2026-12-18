/**
 * Root Navigation Layout & Role-Based Route Guard
 *
 * Sets up the top-level Stack navigator (Customer tabs, Auth screens, Dealer flow,
 * Product Details, Service Booking, and Notifications), wraps the app in SafeArea,
 * Auth, Products, and Cart providers, and enforces role-based navigation on startup.
 */

import {
  Stack,
  useRootNavigationState,
  useRouter,
  useSegments,
} from "expo-router";
import { StatusBar } from "expo-status-bar";
import React, { useEffect, useRef } from "react";

import { AquaPureSplash } from "../components/aquapure/AquaPureSplash";
import { AppPopupModal } from "../components/aquapure/ResponsiveShell";
import { AQUAPURE_COLORS } from "../constants/aquapureTheme";
import {
  AuthProvider,
  getDashboardRouteForProfile,
  useAuth,
} from "../context/AuthContext";
import { CartProvider } from "../context/CartContext";
import { ProductsProvider } from "../context/ProductsContext";
import { SystemNotificationBridge } from "../services/systemNotificationService";

export const unstable_settings = {
  anchor: "(tabs)",
};

function RoleBasedNavigationGuard({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const routerRef = useRef(router);

  useEffect(() => {
    routerRef.current = router;
  }, [router]);
  const segments = useSegments();
  const rootNavigationState = useRootNavigationState();
  const { isAuthLoading, isAuthenticated, userProfile, authFeedback, clearAuthFeedback } =
    useAuth();
  const lastRedirectKeyRef = useRef<string | null>(null);

  const segmentList = segments as string[];
  const currentPath = segmentList.join("/");
  const topSegment = segmentList[0];
  const secondSegment = segmentList[1];

  useEffect(() => {
    if (isAuthLoading || !rootNavigationState?.key || !topSegment) return;

    let targetRoute: string | null = null;

    // 1. Protect all Dealer routes from unauthenticated users and customers.
    if (!isAuthenticated && topSegment === "(dealer)") {
      targetRoute = "/(auth)/login";
    } else if (isAuthenticated && userProfile?.role !== "dealer" && topSegment === "(dealer)") {
      targetRoute = "/(tabs)";
    } else if (isAuthenticated && userProfile?.role === "dealer") {
      // 2. Route authenticated dealers strictly based on admin approval status.
      if (userProfile.dealerStatus === "rejected") {
        if (topSegment !== "(dealer)" || secondSegment !== "rejected") {
          targetRoute = "/(dealer)/rejected";
        }
      } else if (userProfile.dealerStatus === "approved") {
        const isInsideApprovedDealerArea =
          (topSegment === "(dealer)" &&
            secondSegment !== "pending" &&
            secondSegment !== "rejected") ||
          topSegment === "edit-profile" ||
          topSegment === "notifications";

        if (!isInsideApprovedDealerArea) {
          targetRoute = "/(dealer)/portal";
        }
      } else {
        // Default pending/null dealerStatus to the pending approval screen.
        if (topSegment !== "(dealer)" || secondSegment !== "pending") {
          targetRoute = "/(dealer)/pending";
        }
      }
    } else if (isAuthenticated && userProfile?.role !== "dealer" && topSegment === "(auth)") {
      // 3. If a customer already has an active session and lands on an auth screen, send to Customer Dashboard.
      targetRoute = getDashboardRouteForProfile(userProfile);
    }

    if (!targetRoute) {
      lastRedirectKeyRef.current = null;
      return;
    }

    const redirectKey = `${currentPath}->${targetRoute}`;
    if (lastRedirectKeyRef.current === redirectKey) {
      return;
    }

    lastRedirectKeyRef.current = redirectKey;
    routerRef.current.replace(targetRoute as never);
  }, [
    isAuthLoading,
    isAuthenticated,
    userProfile?.role,
    userProfile?.dealerStatus,
    currentPath,
    topSegment,
    secondSegment,
    rootNavigationState?.key,
  ]);

  return (
    <>
      {children}
      <AppPopupModal
        visible={Boolean(authFeedback)}
        title={authFeedback?.title ?? ""}
        message={authFeedback?.message ?? ""}
        variant={authFeedback?.variant ?? "info"}
        onClose={clearAuthFeedback}
      />
    </>
  );
}

export default function RootLayout() {
  return (
    <AuthProvider>
      <ProductsProvider>
        <CartProvider>
          <SystemNotificationBridge />
          <RoleBasedNavigationGuard>
            <StatusBar style="dark" />
            <Stack
              screenOptions={{
                headerStyle: { backgroundColor: AQUAPURE_COLORS.secondary },
                headerTintColor: AQUAPURE_COLORS.primary,
                headerTitleStyle: { fontWeight: "700", color: AQUAPURE_COLORS.text },
                contentStyle: { backgroundColor: AQUAPURE_COLORS.background },
              }}>
              {/* Customer Dashboard Tabs */}
              <Stack.Screen name="(tabs)" options={{ headerShown: false }} />

              {/* Separate Dealer Flow (Pending, Rejected, Approved Dealer Portal) */}
              <Stack.Screen name="(dealer)" options={{ headerShown: false }} />

              {/* Common Sign In, Customer Registration, Dealer Application & Reset */}
              <Stack.Screen name="(auth)/login" options={{ title: "Sign In" }} />
              <Stack.Screen
                name="(auth)/register"
                options={{ title: "Customer Registration" }}
              />
              <Stack.Screen
                name="(auth)/dealer-apply"
                options={{ title: "Apply as Dealer" }}
              />
              <Stack.Screen
                name="(auth)/forgot-password"
                options={{ title: "Reset Password" }}
              />

              {/* Customer Product Details, Checkout, Orders, Service Booking & Notifications */}
              <Stack.Screen name="product/[id]" options={{ title: "Product Details" }} />
              <Stack.Screen name="checkout" options={{ title: "Checkout" }} />
              <Stack.Screen name="order/[id]" options={{ title: "Order Details" }} />
              <Stack.Screen
                name="service-booking"
                options={{ title: "Book a Service" }}
              />
              <Stack.Screen
                name="notifications"
                options={{ title: "Notifications" }}
              />
              <Stack.Screen
                name="edit-profile"
                options={{ title: "Edit Profile & Address" }}
              />
            </Stack>

            <AquaPureSplash />
          </RoleBasedNavigationGuard>
        </CartProvider>
      </ProductsProvider>
    </AuthProvider>
  );
}
