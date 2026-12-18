/**
 * OpenStreetMap Nominatim Geocoding Helper for Admin Web Dashboard
 *
 * Searches Indian street/city/pincode locations and reverse-geocodes
 * browser GPS coordinates without custom forbidden Fetch headers.
 */

function normalizeNominatimRecord(record) {
  const details = record.address || {};
  const streetParts = [
    details.house_number,
    details.road,
    details.neighbourhood || details.suburb || details.residential,
  ].filter((part) => Boolean(part && String(part).trim()));

  const fallbackLabel = String(record.display_name || "")
    .split(",")
    .slice(0, 2)
    .join(", ")
    .trim();

  const city =
    details.city ||
    details.town ||
    details.village ||
    details.state_district ||
    details.county ||
    "";

  const state = String(details.state || "");
  const pincode = String(details.postcode || "")
    .replace(/\D/g, "")
    .slice(0, 6);

  const addressLine =
    streetParts.length > 0 ? streetParts.join(", ") : fallbackLabel;

  const base = [addressLine, city, state].filter(Boolean).join(", ");
  const formattedAddress = pincode
    ? `${base}${base ? " - " : ""}${pincode}`
    : base || String(record.display_name || "");

  return {
    placeId: String(record.place_id),
    displayName: String(record.display_name || formattedAddress),
    formattedAddress,
    city,
    state,
    pincode,
  };
}

export async function searchOpenStreetMapAddresses(searchQuery) {
  const trimmed = String(searchQuery ?? "").trim();
  if (trimmed.length < 3) {
    throw new Error("Enter at least 3 characters (area, city, or pincode).");
  }

  const url =
    "https://nominatim.openstreetmap.org/search?format=json&addressdetails=1&countrycodes=in&limit=5&accept-language=en&q=" +
    encodeURIComponent(trimmed);

  const response = await fetch(url, {
    method: "GET",
    headers: { Accept: "application/json" },
  });

  if (!response.ok) {
    throw new Error("Could not reach OpenStreetMap address lookup service.");
  }

  const records = await response.json();
  if (!Array.isArray(records)) return [];
  return records.map(normalizeNominatimRecord);
}

export async function detectCurrentAddressFromOpenStreetMap() {
  if (typeof navigator === "undefined" || !navigator.geolocation) {
    throw new Error(
      "Browser GPS is unavailable. Type your area, city, or pincode to auto-fill."
    );
  }

  const coords = await new Promise((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(
      (pos) =>
        resolve({
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
        }),
      (err) => {
        if (err && Number(err.code) === 1) {
          reject(
            new Error(
              "Location permission denied. Allow location access or search by area, city, or pincode."
            )
          );
          return;
        }
        reject(
          new Error(
            "Unable to get exact browser GPS location. Search by area, city, or pincode instead."
          )
        );
      },
      { enableHighAccuracy: true, timeout: 14000, maximumAge: 0 }
    );
  });

  const url =
    `https://nominatim.openstreetmap.org/reverse?format=json&addressdetails=1&zoom=18&accept-language=en` +
    `&lat=${encodeURIComponent(String(coords.latitude))}&lon=${encodeURIComponent(String(coords.longitude))}`;

  const response = await fetch(url, {
    method: "GET",
    headers: { Accept: "application/json" },
  });

  if (!response.ok) {
    throw new Error("Could not resolve current coordinates via OpenStreetMap.");
  }

  const record = await response.json();
  if (!record || !record.place_id) {
    throw new Error("No OpenStreetMap address found for your current location.");
  }

  return normalizeNominatimRecord(record);
}
