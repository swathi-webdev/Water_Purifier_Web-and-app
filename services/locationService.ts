/**
 * OpenStreetMap Location & Address Search Service (Stage 7)
 *
 * Uses the free OpenStreetMap Nominatim Geocoding API (no API key required)
 * so customers and dealers can search Indian street/city/pincode locations or
 * detect their current GPS coordinates and auto-fill address fields before
 * saving to Firestore.
 */

import * as Location from "expo-location";
import { Platform } from "react-native";

export interface OpenStreetMapAddressSuggestion {
  placeId: string;
  displayName: string;
  addressLine: string;
  city: string;
  state: string;
  pincode: string;
  latitude: string;
  longitude: string;
}

interface NominatimAddressDetails {
  house_number?: string;
  building?: string;
  road?: string;
  neighbourhood?: string;
  quarter?: string;
  suburb?: string;
  residential?: string;
  locality?: string;
  hamlet?: string;
  village?: string;
  town?: string;
  city?: string;
  county?: string;
  state_district?: string;
  state?: string;
  postcode?: string;
}

interface NominatimSearchRecord {
  place_id: number | string;
  display_name?: string;
  lat?: string;
  lon?: string;
  address?: NominatimAddressDetails;
}

function buildNominatimHeaders(): Record<string, string> {
  const headers: Record<string, string> = {
    Accept: "application/json",
  };
  // Browsers disallow custom User-Agent headers in fetch(); include only on native.
  if (Platform.OS !== "web") {
    headers["User-Agent"] = "AquaPureWaterPurifierApp/1.0";
  }
  return headers;
}

function normalizeNominatimRecord(
  record: NominatimSearchRecord
): OpenStreetMapAddressSuggestion {
  const details = record.address || {};

  const streetParts = [
    details.house_number,
    details.building,
    details.road,
    details.neighbourhood ||
      details.quarter ||
      details.suburb ||
      details.residential ||
      details.locality ||
      details.hamlet,
  ].filter((part): part is string => Boolean(part && part.trim()));

  const fallbackLabel = String(record.display_name || "")
    .split(",")
    .slice(0, 2)
    .join(", ")
    .trim();

  const cityValue =
    details.city ||
    details.town ||
    details.village ||
    details.state_district ||
    details.county ||
    "";

  const uniqueStreetParts: string[] = [];
  for (const part of streetParts) {
    const trimmed = part.trim();
    if (trimmed && !uniqueStreetParts.includes(trimmed)) {
      uniqueStreetParts.push(trimmed);
    }
  }

  return {
    placeId: String(record.place_id),
    displayName: String(record.display_name || fallbackLabel),
    addressLine:
      uniqueStreetParts.length > 0 ? uniqueStreetParts.join(", ") : fallbackLabel,
    city: String(cityValue),
    state: String(details.state || ""),
    pincode: String(details.postcode || "").replace(/\D/g, "").slice(0, 6),
    latitude: String(record.lat || ""),
    longitude: String(record.lon || ""),
  };
}

/**
 * Formats an OpenStreetMap suggestion into a single full address string.
 */
export function formatOpenStreetMapFullAddress(
  suggestion: OpenStreetMapAddressSuggestion
): string {
  const base = [suggestion.addressLine, suggestion.city, suggestion.state]
    .filter(Boolean)
    .join(", ");
  return suggestion.pincode ? `${base}${base ? " - " : ""}${suggestion.pincode}` : base;
}

/**
 * Queries OpenStreetMap Nominatim for matching locations in India.
 * Returns normalized fields ready to auto-populate address forms.
 */
export async function searchAddressesWithOpenStreetMap(
  searchQuery: string
): Promise<OpenStreetMapAddressSuggestion[]> {
  const trimmedQuery = searchQuery.trim();
  if (trimmedQuery.length < 3) {
    throw new Error("Enter at least 3 characters (area, city, or pincode) to search.");
  }

  const endpointUrl =
    "https://nominatim.openstreetmap.org/search?format=json&addressdetails=1&countrycodes=in&limit=5&accept-language=en&q=" +
    encodeURIComponent(trimmedQuery);

  const response = await fetch(endpointUrl, {
    method: "GET",
    headers: buildNominatimHeaders(),
  });

  if (!response.ok) {
    throw new Error(
      "Could not reach OpenStreetMap address service. Please enter your address manually."
    );
  }

  const rawResults = (await response.json()) as NominatimSearchRecord[];
  if (!Array.isArray(rawResults)) {
    return [];
  }

  return rawResults.map(normalizeNominatimRecord);
}

/**
 * Reverse-geocodes latitude & longitude using OpenStreetMap Nominatim.
 */
export async function reverseGeocodeWithOpenStreetMap(
  latitude: number,
  longitude: number
): Promise<OpenStreetMapAddressSuggestion> {
  const endpointUrl =
    `https://nominatim.openstreetmap.org/reverse?format=json&addressdetails=1&zoom=18&accept-language=en` +
    `&lat=${encodeURIComponent(String(latitude))}&lon=${encodeURIComponent(String(longitude))}`;

  const response = await fetch(endpointUrl, {
    method: "GET",
    headers: buildNominatimHeaders(),
  });

  if (!response.ok) {
    throw new Error(
      "Could not resolve your current address from OpenStreetMap. Please search by area or pincode."
    );
  }

  const record = (await response.json()) as NominatimSearchRecord;
  if (!record || !record.place_id) {
    throw new Error("OpenStreetMap did not find an address for these coordinates.");
  }

  return normalizeNominatimRecord(record);
}

async function withTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
  let timerId: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_, reject) => {
        timerId = setTimeout(() => reject(new Error("Location request timed out.")), timeoutMs);
      }),
    ]);
  } finally {
    if (timerId) {
      clearTimeout(timerId);
    }
  }
}

async function reverseCoordsToSuggestion(
  latitude: number,
  longitude: number
): Promise<OpenStreetMapAddressSuggestion> {
  const osmPromise = reverseGeocodeWithOpenStreetMap(latitude, longitude).catch(
    () => null
  );
  const nativePromise =
    Platform.OS !== "web"
      ? Location.reverseGeocodeAsync({ latitude, longitude })
          .then((list) => list?.[0] ?? null)
          .catch(() => null)
      : Promise.resolve(null);

  const [osm, nativeFirst] = await Promise.all([osmPromise, nativePromise]);

  const nativeStreetParts: string[] = [];
  if (nativeFirst) {
    for (const part of [
      nativeFirst.streetNumber,
      nativeFirst.street,
      nativeFirst.name,
      nativeFirst.district || nativeFirst.subregion,
    ]) {
      const trimmed = typeof part === "string" ? part.trim() : "";
      if (
        trimmed &&
        !nativeStreetParts.includes(trimmed) &&
        !/^[A-Z0-9]{4}\+[A-Z0-9]{2,3}$/i.test(trimmed)
      ) {
        nativeStreetParts.push(trimmed);
      }
    }
  }

  const nativeAddressLine = nativeStreetParts.join(", ");
  const nativeCity = String(
    nativeFirst?.city || nativeFirst?.subregion || nativeFirst?.district || ""
  ).trim();
  const nativeState = String(nativeFirst?.region || "").trim();
  const nativePincode = String(nativeFirst?.postalCode || "")
    .replace(/\D/g, "")
    .slice(0, 6);

  if (osm) {
    const city = osm.city || nativeCity;
    const state = osm.state || nativeState;
    const pincode = osm.pincode || nativePincode;
    const addressLine =
      osm.addressLine && osm.addressLine !== city
        ? osm.addressLine
        : nativeAddressLine || osm.addressLine || city;

    return {
      ...osm,
      addressLine,
      city,
      state,
      pincode,
    };
  }

  if (nativeFirst && (nativeAddressLine || nativeCity)) {
    const displayName = [nativeAddressLine, nativeCity, nativeState, nativePincode]
      .filter(Boolean)
      .join(", ");
    return {
      placeId: `gps-${latitude.toFixed(5)}-${longitude.toFixed(5)}`,
      displayName,
      addressLine: nativeAddressLine || nativeCity,
      city: nativeCity,
      state: nativeState,
      pincode: nativePincode,
      latitude: String(latitude),
      longitude: String(longitude),
    };
  }

  throw new Error(
    "Could not resolve your exact GPS address. Please search your area or pincode above."
  );
}

/**
 * Requests accurate device/browser GPS location and resolves it into an address.
 */
export async function detectCurrentAddressWithOpenStreetMap(): Promise<OpenStreetMapAddressSuggestion> {
  if (Platform.OS !== "web") {
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== "granted") {
      throw new Error(
        "Location permission denied. Allow location access in settings or search your area/pincode above."
      );
    }

    if (Platform.OS === "android") {
      try {
        await Location.enableNetworkProviderAsync();
      } catch {
        // User declined or dialog not needed; continue checking GPS provider status.
      }
    }

    let coords: { latitude: number; longitude: number } | null = null;
    try {
      const highAcc = await withTimeout(
        Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High }),
        12000
      );
      coords = {
        latitude: highAcc.coords.latitude,
        longitude: highAcc.coords.longitude,
      };
    } catch {
      try {
        const balanced = await withTimeout(
          Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }),
          8000
        );
        coords = {
          latitude: balanced.coords.latitude,
          longitude: balanced.coords.longitude,
        };
      } catch {
        const lastKnown = await Location.getLastKnownPositionAsync({
          maxAge: 120000,
          requiredAccuracy: 500,
        }).catch(() => null);
        if (lastKnown?.coords) {
          coords = {
            latitude: lastKnown.coords.latitude,
            longitude: lastKnown.coords.longitude,
          };
        }
      }
    }

    if (!coords) {
      throw new Error(
        "Could not get an accurate GPS fix. Turn on High Accuracy Location on your phone or search your area/pincode above."
      );
    }

    return reverseCoordsToSuggestion(coords.latitude, coords.longitude);
  }

  const nav =
    typeof globalThis !== "undefined"
      ? (globalThis as { navigator?: GeolocationNavigator }).navigator
      : undefined;
  const geolocation = nav?.geolocation;

  if (!geolocation) {
    throw new Error(
      "Browser GPS is unavailable on this connection. Search your area, city, or pincode above instead."
    );
  }

  try {
    const coords = await new Promise<{ latitude: number; longitude: number }>(
      (resolve, reject) => {
        geolocation.getCurrentPosition(
          (position) =>
            resolve({
              latitude: position.coords.latitude,
              longitude: position.coords.longitude,
            }),
          (geoError) => reject(geoError),
          { enableHighAccuracy: true, timeout: 14000, maximumAge: 0 }
        );
      }
    );
    return await reverseCoordsToSuggestion(coords.latitude, coords.longitude);
  } catch (error) {
    const geoCode =
      typeof error === "object" && error !== null && "code" in error
        ? Number((error as { code?: unknown }).code)
        : 0;
    if (geoCode === 1) {
      throw new Error(
        "Location permission denied. Allow location access in browser or search your area/pincode above."
      );
    }
    throw new Error(
      "Unable to get exact browser GPS location (requires HTTPS or enabled location). Search your area, city, or pincode above."
    );
  }
}

interface GeolocationNavigator {
  geolocation?: {
    getCurrentPosition: (
      success: (pos: { coords: { latitude: number; longitude: number } }) => void,
      error: (err: { code: number; message: string }) => void,
      options?: { enableHighAccuracy?: boolean; timeout?: number; maximumAge?: number }
    ) => void;
  };
}
