/**
 * Product Image URL Sanitization Helpers
 *
 * Normalizes image URLs from Firestore and static catalog entries so React Native
 * `<Image>` receives valid HTTPS URLs on both Expo Go and release Android APKs.
 */

const PRIVATE_HTTP_HOST_PREFIXES = [
  "localhost",
  "127.0.0.1",
  "10.",
  "192.168.",
  "172.16.",
  "172.17.",
  "172.18.",
  "172.19.",
  "172.2",
  "172.30.",
  "172.31.",
];

const KNOWN_HTTPS_HOSTS = [
  "res.cloudinary.com/",
  "firebasestorage.googleapis.com/",
  "storage.googleapis.com/",
  "lh3.googleusercontent.com/",
];

function isPrivateNetworkHost(hostname: string): boolean {
  const lower = hostname.toLowerCase();
  return PRIVATE_HTTP_HOST_PREFIXES.some((prefix) => lower.startsWith(prefix));
}

/**
 * Normalizes and validates a remote image URL.
 * Returns "" for empty values, placeholder text (e.g. "leave empty for now"),
 * or non-HTTP(S) strings so callers can fall back immediately to local images.
 */
export function sanitizeProductImageUrl(rawUrl: unknown): string {
  if (typeof rawUrl !== "string") {
    return "";
  }

  let candidate = rawUrl.trim().replace(/^["']|["']$/g, "");
  if (!candidate) {
    return "";
  }

  if (/^data:image\/(png|jpe?g|webp|gif|svg\+xml);base64,[A-Za-z0-9+/=]+$/i.test(candidate)) {
    return candidate;
  }

  if (candidate.startsWith("//")) {
    candidate = `https:${candidate}`;
  } else if (
    !/^[a-zA-Z][a-zA-Z\d+\-.]*:/.test(candidate) &&
    (KNOWN_HTTPS_HOSTS.some((prefix) => candidate.toLowerCase().startsWith(prefix)) ||
      candidate.toLowerCase().startsWith("www."))
  ) {
    candidate = `https://${candidate}`;
  }

  // Reject bare placeholder phrases containing spaces without a URL scheme.
  if (!/^https?:\/\//i.test(candidate)) {
    return "";
  }

  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return "";
    }

    // Android 9+ blocks cleartext http:// traffic in Expo Go / APKs by default.
    if (parsed.protocol === "http:" && !isPrivateNetworkHost(parsed.hostname)) {
      parsed.protocol = "https:";
    }

    if (!parsed.hostname || (!parsed.hostname.includes(".") && parsed.hostname !== "localhost")) {
      return "";
    }

    return parsed.toString();
  } catch {
    return "";
  }
}

/**
 * Returns the first valid sanitized URL from candidate fields, or "".
 */
export function pickFirstValidImageUrl(...candidates: unknown[]): string {
  for (const candidate of candidates) {
    const sanitized = sanitizeProductImageUrl(candidate);
    if (sanitized) {
      return sanitized;
    }
  }
  return "";
}
