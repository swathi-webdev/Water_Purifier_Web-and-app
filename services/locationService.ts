/**
 * OpenStreetMap Location & Address Search Service (Stage 7)
 *
 * Uses the free OpenStreetMap Nominatim Geocoding API (no API key required)
 * so customers and dealers can search Indian street/city/pincode locations or
 * detect their current GPS coordinates and auto-fill address fields before
 * saving to Firestore.
 */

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
  road?: string;
  neighbourhood?: string;
  suburb?: string;
  residential?: string;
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
    details.road,
    details.neighbourhood || details.suburb || details.residential,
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

  return {
    placeId: String(record.place_id),
    displayName: String(record.display_name || fallbackLabel),
    addressLine: streetParts.length > 0 ? streetParts.join(", ") : fallbackLabel,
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
    `https://nominatim.openstreetmap.org/reverse?format=json&addressdetails=1&accept-language=en` +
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

/**
 * Requests device/browser GPS location and resolves it into an OpenStreetMap address.
 */
export async function detectCurrentAddressWithOpenStreetMap(): Promise<OpenStreetMapAddressSuggestion> {
  const nav =
    typeof globalThis !== "undefined"
      ? (globalThis as { navigator?: GeolocationNavigator }).navigator
      : undefined;
  const geolocation = nav?.geolocation;
  if (!geolocation) {
    throw new Error(
      "GPS location is unavailable on this device. Search your area, city, or pincode above instead."
    );
  }

  const coords = await new Promise<{ latitude: number; longitude: number }>(
    (resolve, reject) => {
      geolocation.getCurrentPosition(
        (position) =>
          resolve({
            latitude: position.coords.latitude,
            longitude: position.coords.longitude,
          }),
        (geoError) => {
          if (geoError.code === 1) {
            reject(
              new Error(
                "Location permission denied. Allow location access or search your area/pincode above."
              )
            );
            return;
          }
          reject(
            new Error(
              "Unable to detect your GPS location right now. Please search your area or pincode above."
            )
          );
        },
        { enableHighAccuracy: true, timeout: 10000, maximumAge: 30000 }
      );
    }
  );

  return reverseGeocodeWithOpenStreetMap(coords.latitude, coords.longitude);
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
