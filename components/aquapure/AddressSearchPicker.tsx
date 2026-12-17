/**
 * Reusable OpenStreetMap Address Search & Auto-Fill Picker (Stage 7)
 *
 * Shared across Checkout, Edit Profile, Book Service, and Dealer Apply screens.
 * Supports live debounced OpenStreetMap autocomplete, one-tap GPS auto-fill,
 * loading feedback, and error handling in AquaPure primary/secondary theme.
 */

import { Ionicons } from "@expo/vector-icons";
import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

import {
  AQUAPURE_COLORS,
  AQUAPURE_RADIUS,
  AQUAPURE_SPACING,
} from "../../constants/aquapureTheme";
import {
  detectCurrentAddressWithOpenStreetMap,
  type OpenStreetMapAddressSuggestion,
  searchAddressesWithOpenStreetMap,
} from "../../services/locationService";

interface AddressSearchPickerProps {
  onSelectAddress: (suggestion: OpenStreetMapAddressSuggestion) => void;
  title?: string;
}

export function AddressSearchPicker({
  onSelectAddress,
  title = "Auto-Fill Address via OpenStreetMap",
}: AddressSearchPickerProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [isSearching, setIsSearching] = useState(false);
  const [isDetectingLocation, setIsDetectingLocation] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [filledStatusMessage, setFilledStatusMessage] = useState<string | null>(
    null
  );
  const [suggestions, setSuggestions] = useState<
    OpenStreetMapAddressSuggestion[]
  >([]);
  const [hasSearchedOnce, setHasSearchedOnce] = useState(false);

  // Live debounced OpenStreetMap autocomplete as the user types >= 3 chars.
  useEffect(() => {
    const trimmed = searchQuery.trim();
    if (trimmed.length < 3) {
      setSuggestions([]);
      setHasSearchedOnce(false);
      return;
    }

    let isCancelled = false;
    const timer = setTimeout(async () => {
      try {
        setIsSearching(true);
        setSearchError(null);
        const matchedAddresses = await searchAddressesWithOpenStreetMap(trimmed);
        if (!isCancelled) {
          setSuggestions(matchedAddresses);
          setHasSearchedOnce(true);
        }
      } catch (error) {
        if (!isCancelled) {
          setSearchError(
            error instanceof Error
              ? error.message
              : "Unable to search addresses right now."
          );
          setSuggestions([]);
        }
      } finally {
        if (!isCancelled) {
          setIsSearching(false);
        }
      }
    }, 450);

    return () => {
      isCancelled = true;
      clearTimeout(timer);
    };
  }, [searchQuery]);

  async function handleSearchOpenStreetMap() {
    setSearchError(null);
    setHasSearchedOnce(true);

    try {
      setIsSearching(true);
      const matchedAddresses = await searchAddressesWithOpenStreetMap(searchQuery);
      setSuggestions(matchedAddresses);
      if (matchedAddresses.length === 1) {
        handleChooseSuggestion(matchedAddresses[0]);
      }
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "Unable to search addresses right now.";
      setSearchError(message);
      setSuggestions([]);
    } finally {
      setIsSearching(false);
    }
  }

  async function handleUseCurrentLocation() {
    setSearchError(null);
    setFilledStatusMessage(null);
    setIsDetectingLocation(true);
    try {
      const detected = await detectCurrentAddressWithOpenStreetMap();
      onSelectAddress(detected);
      setSuggestions([]);
      setSearchQuery("");
      setHasSearchedOnce(false);
      setFilledStatusMessage(
        `Auto-filled: ${[detected.addressLine, detected.city, detected.pincode]
          .filter(Boolean)
          .join(", ")}`
      );
    } catch (error) {
      setSearchError(
        error instanceof Error
          ? error.message
          : "Unable to auto-fill current location."
      );
    } finally {
      setIsDetectingLocation(false);
    }
  }

  function handleChooseSuggestion(selectedItem: OpenStreetMapAddressSuggestion) {
    onSelectAddress(selectedItem);
    setSuggestions([]);
    setSearchQuery("");
    setHasSearchedOnce(false);
    setSearchError(null);
    setFilledStatusMessage(
      `Auto-filled: ${[
        selectedItem.addressLine,
        selectedItem.city,
        selectedItem.pincode,
      ]
        .filter(Boolean)
        .join(", ")}`
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.headerRow}>
        <View style={styles.titleRow}>
          <Ionicons
            name="map-outline"
            size={16}
            color={AQUAPURE_COLORS.primary}
          />
          <Text style={styles.headerTitle}>{title}</Text>
        </View>
      </View>

      <View style={styles.searchBarRow}>
        <TextInput
          value={searchQuery}
          onChangeText={(text) => {
            setSearchQuery(text);
            if (filledStatusMessage) setFilledStatusMessage(null);
          }}
          placeholder="Type area, street, city, or pincode..."
          placeholderTextColor={AQUAPURE_COLORS.textLight}
          returnKeyType="search"
          onSubmitEditing={handleSearchOpenStreetMap}
          style={styles.searchInput}
        />
        <Pressable
          onPress={handleSearchOpenStreetMap}
          disabled={isSearching || isDetectingLocation}
          style={[
            styles.searchButton,
            (isSearching || isDetectingLocation) && styles.buttonDisabled,
          ]}>
          {isSearching ? (
            <ActivityIndicator size="small" color={AQUAPURE_COLORS.secondary} />
          ) : (
            <Ionicons
              name="search"
              size={18}
              color={AQUAPURE_COLORS.secondary}
            />
          )}
        </Pressable>
      </View>

      <Pressable
        onPress={handleUseCurrentLocation}
        disabled={isDetectingLocation || isSearching}
        style={[
          styles.detectLocationButton,
          (isDetectingLocation || isSearching) && styles.buttonDisabled,
        ]}>
        {isDetectingLocation ? (
          <ActivityIndicator size="small" color={AQUAPURE_COLORS.primary} />
        ) : (
          <Ionicons
            name="locate-outline"
            size={16}
            color={AQUAPURE_COLORS.primary}
          />
        )}
        <Text style={styles.detectLocationText}>
          {isDetectingLocation
            ? "Detecting address from OpenStreetMap..."
            : "Use Current Location (Auto-Fill)"}
        </Text>
      </Pressable>

      {filledStatusMessage ? (
        <View style={styles.filledBanner}>
          <Ionicons
            name="checkmark-circle"
            size={15}
            color={AQUAPURE_COLORS.success}
          />
          <Text style={styles.filledBannerText} numberOfLines={2}>
            {filledStatusMessage}
          </Text>
        </View>
      ) : null}

      {searchError ? (
        <Text style={styles.errorText}>{searchError}</Text>
      ) : null}

      {!isSearching &&
      hasSearchedOnce &&
      !searchError &&
      suggestions.length === 0 ? (
        <Text style={styles.emptyText}>
          No matching location found. Try a broader city or area name, or enter
          manually below.
        </Text>
      ) : null}

      {suggestions.length > 0 ? (
        <View style={styles.resultsList}>
          {suggestions.map((item) => (
            <Pressable
              key={item.placeId}
              onPress={() => handleChooseSuggestion(item)}
              style={styles.resultRow}>
              <Ionicons
                name="location-outline"
                size={16}
                color={AQUAPURE_COLORS.primary}
                style={styles.resultIcon}
              />
              <View style={styles.resultTextColumn}>
                <Text style={styles.resultTitle} numberOfLines={2}>
                  {item.displayName}
                </Text>
                <Text style={styles.resultMeta}>
                  {[item.city, item.state, item.pincode]
                    .filter(Boolean)
                    .join(" • ") || "Tap to auto-fill address fields"}
                </Text>
              </View>
            </Pressable>
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: AQUAPURE_COLORS.primaryLight,
    borderRadius: AQUAPURE_RADIUS.md,
    borderWidth: 1,
    borderColor: AQUAPURE_COLORS.border,
    padding: AQUAPURE_SPACING.sm,
    marginBottom: AQUAPURE_SPACING.md,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 8,
  },
  titleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  headerTitle: {
    fontSize: 13,
    fontWeight: "700",
    color: AQUAPURE_COLORS.primaryDark,
  },
  searchBarRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  searchInput: {
    flex: 1,
    backgroundColor: AQUAPURE_COLORS.secondary,
    borderWidth: 1,
    borderColor: AQUAPURE_COLORS.border,
    borderRadius: AQUAPURE_RADIUS.sm,
    paddingHorizontal: AQUAPURE_SPACING.sm,
    paddingVertical: 9,
    fontSize: 13,
    color: AQUAPURE_COLORS.text,
  },
  searchButton: {
    width: 40,
    height: 40,
    borderRadius: AQUAPURE_RADIUS.sm,
    backgroundColor: AQUAPURE_COLORS.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  detectLocationButton: {
    marginTop: 8,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    backgroundColor: AQUAPURE_COLORS.secondary,
    borderWidth: 1,
    borderColor: AQUAPURE_COLORS.primary,
    borderRadius: AQUAPURE_RADIUS.sm,
    paddingVertical: 8,
    paddingHorizontal: AQUAPURE_SPACING.sm,
  },
  detectLocationText: {
    fontSize: 12,
    fontWeight: "700",
    color: AQUAPURE_COLORS.primary,
  },
  buttonDisabled: {
    opacity: 0.7,
  },
  filledBanner: {
    marginTop: 8,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: AQUAPURE_COLORS.successBackground,
    borderRadius: AQUAPURE_RADIUS.sm,
    paddingHorizontal: AQUAPURE_SPACING.sm,
    paddingVertical: 6,
  },
  filledBannerText: {
    flex: 1,
    fontSize: 11,
    fontWeight: "600",
    color: AQUAPURE_COLORS.success,
  },
  errorText: {
    marginTop: 6,
    fontSize: 12,
    color: AQUAPURE_COLORS.danger,
  },
  emptyText: {
    marginTop: 6,
    fontSize: 12,
    color: AQUAPURE_COLORS.textMuted,
  },
  resultsList: {
    marginTop: 8,
    backgroundColor: AQUAPURE_COLORS.secondary,
    borderRadius: AQUAPURE_RADIUS.sm,
    borderWidth: 1,
    borderColor: AQUAPURE_COLORS.border,
    overflow: "hidden",
  },
  resultRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    padding: 10,
    borderBottomWidth: 1,
    borderBottomColor: AQUAPURE_COLORS.border,
  },
  resultIcon: {
    marginTop: 2,
    marginRight: 8,
  },
  resultTextColumn: {
    flex: 1,
  },
  resultTitle: {
    fontSize: 12,
    fontWeight: "600",
    color: AQUAPURE_COLORS.text,
    lineHeight: 17,
  },
  resultMeta: {
    marginTop: 2,
    fontSize: 11,
    color: AQUAPURE_COLORS.primary,
    fontWeight: "600",
  },
});
