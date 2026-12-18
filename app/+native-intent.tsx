/**
 * Native Deep Link Sanitizer
 *
 * Ensures initial Android/iOS launch URLs (including Expo Go dev URLs or
 * custom scheme intents without a path) always resolve to a valid route path
 * so Expo Router reliably seeds its initial navigation state.
 */
export function redirectSystemPath({
  path,
}: {
  path: string;
  initial: boolean;
}): string {
  try {
    if (
      !path ||
      path === "" ||
      path.includes("://") ||
      /^\/?\d+\.\d+\.\d+\.\d+(:\d+)?(\/--\/)?$/.test(path)
    ) {
      return "/";
    }
    return path.startsWith("/") ? path : `/${path}`;
  } catch {
    return "/";
  }
}
