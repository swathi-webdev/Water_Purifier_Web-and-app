/**
 * AquaPure Splash Screen Overlay
 *
 * Displays the branded AquaPure welcome screen briefly on startup,
 * then fades out smoothly into the main Customer Home screen.
 */

import { Ionicons } from "@expo/vector-icons";
import React, { useEffect, useRef, useState } from "react";
import { Animated, Easing, Platform, StyleSheet, Text, View } from "react-native";

const USE_NATIVE_DRIVER = Platform.OS !== "web";

import { AQUAPURE_COLORS } from "../../constants/aquapureTheme";
import { useAuth } from "../../context/AuthContext";

function resolveWelcomeDisplayName(
  fullName?: string,
  displayName?: string | null,
  email?: string | null
): string | null {
  const cleanFullName = (fullName ?? "").trim();
  if (
    cleanFullName &&
    cleanFullName !== "AquaPure Customer" &&
    cleanFullName !== "AquaPure User"
  ) {
    return cleanFullName;
  }
  const cleanDisplay = (displayName ?? "").trim();
  if (cleanDisplay) return cleanDisplay;
  const emailPrefix = (email ?? "").split("@")[0]?.trim();
  return emailPrefix || null;
}

export function AquaPureSplash() {
  const { isAuthenticated, userProfile, currentUser } = useAuth();
  const [isVisible, setIsVisible] = useState(true);

  const fadeAnimation = useRef(new Animated.Value(1)).current;
  const cardScale = useRef(new Animated.Value(0.86)).current;
  const textSlide = useRef(new Animated.Value(16)).current;
  const haloPulse = useRef(new Animated.Value(0.95)).current;

  const customerName = isAuthenticated
    ? resolveWelcomeDisplayName(
        userProfile?.fullName,
        currentUser?.displayName,
        userProfile?.email || currentUser?.email
      )
    : null;

  useEffect(() => {
    Animated.parallel([
      Animated.spring(cardScale, {
        toValue: 1,
        friction: 6,
        tension: 65,
        useNativeDriver: USE_NATIVE_DRIVER,
      }),
      Animated.timing(textSlide, {
        toValue: 0,
        duration: 380,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: USE_NATIVE_DRIVER,
      }),
      Animated.loop(
        Animated.sequence([
          Animated.timing(haloPulse, {
            toValue: 1.08,
            duration: 550,
            useNativeDriver: USE_NATIVE_DRIVER,
          }),
          Animated.timing(haloPulse, {
            toValue: 0.95,
            duration: 550,
            useNativeDriver: USE_NATIVE_DRIVER,
          }),
        ])
      ),
    ]).start();

    const hideTimer = setTimeout(() => {
      Animated.timing(fadeAnimation, {
        toValue: 0,
        duration: 280,
        useNativeDriver: USE_NATIVE_DRIVER,
      }).start(() => {
        setIsVisible(false);
      });
    }, 650);

    return () => clearTimeout(hideTimer);
  }, [fadeAnimation, cardScale, textSlide, haloPulse]);

  if (!isVisible) {
    return null;
  }

  return (
    <Animated.View style={[styles.overlay, { opacity: fadeAnimation }]}>
      <View style={styles.decorCircleTop} />
      <View style={styles.decorCircleBottom} />

      <Animated.View
        style={[
          styles.logoContainer,
          { transform: [{ scale: cardScale }] },
        ]}>
        <Animated.View
          style={[styles.haloRing, { transform: [{ scale: haloPulse }] }]}
        />
        <View style={styles.logoCircle}>
          <Ionicons name="water" size={50} color={AQUAPURE_COLORS.primary} />
        </View>
      </Animated.View>

      <Animated.View
        style={[
          styles.textBlock,
          { transform: [{ translateY: textSlide }] },
        ]}>
        <Text style={styles.brandTitle}>AquaPure</Text>
        {customerName ? (
          <View style={styles.welcomeBadge}>
            <Ionicons
              name="sparkles"
              size={14}
              color={AQUAPURE_COLORS.primary}
            />
            <Text style={styles.welcomeBadgeText}>
              Welcome back, {customerName}
            </Text>
          </View>
        ) : (
          <Text style={styles.tagline}>Pure Water. Healthy Living.</Text>
        )}
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: AQUAPURE_COLORS.primary,
    alignItems: "center",
    justifyContent: "center",
    zIndex: 1000,
    overflow: "hidden",
  },
  decorCircleTop: {
    position: "absolute",
    top: -90,
    right: -70,
    width: 240,
    height: 240,
    borderRadius: 120,
    backgroundColor: "rgba(255,255,255,0.08)",
  },
  decorCircleBottom: {
    position: "absolute",
    bottom: -110,
    left: -80,
    width: 280,
    height: 280,
    borderRadius: 140,
    backgroundColor: "rgba(255,255,255,0.06)",
  },
  logoContainer: {
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 18,
  },
  haloRing: {
    position: "absolute",
    width: 124,
    height: 124,
    borderRadius: 62,
    borderWidth: 2,
    borderColor: "rgba(255,255,255,0.35)",
    backgroundColor: "rgba(255,255,255,0.1)",
  },
  logoCircle: {
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: AQUAPURE_COLORS.secondary,
    alignItems: "center",
    justifyContent: "center",
  },
  textBlock: {
    alignItems: "center",
    paddingHorizontal: 24,
  },
  brandTitle: {
    fontSize: 34,
    fontWeight: "800",
    color: AQUAPURE_COLORS.secondary,
    letterSpacing: 0.6,
  },
  tagline: {
    fontSize: 14,
    color: AQUAPURE_COLORS.primaryLight,
    marginTop: 6,
  },
  welcomeBadge: {
    marginTop: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: AQUAPURE_COLORS.secondary,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
  },
  welcomeBadgeText: {
    fontSize: 14,
    fontWeight: "700",
    color: AQUAPURE_COLORS.primary,
  },
});
