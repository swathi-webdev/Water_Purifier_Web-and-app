/**
 * Shared Firestore Timeout & Official REST Fallback Helpers
 *
 * Prevents mobile Expo Go sessions from hanging for 9-30s when Firestore's
 * WebChannel streaming transport stalls on cellular/Wi-Fi networks.
 */

import {
  auth,
  configuredFirebaseApiKey,
  configuredFirebaseProjectId,
} from "./firebaseConfig";

export interface FirestoreRestValue {
  stringValue?: string;
  integerValue?: string;
  doubleValue?: number;
  booleanValue?: boolean;
  nullValue?: null;
  timestampValue?: string;
  arrayValue?: { values?: FirestoreRestValue[] };
  mapValue?: { fields?: Record<string, FirestoreRestValue> };
}

export interface FirestoreRestDocument {
  name?: string;
  fields?: Record<string, FirestoreRestValue>;
}

/**
 * Races a Firestore JS SDK promise against a short timeout.
 */
export function withFirestoreTimeout<T>(
  operation: Promise<T>,
  timeoutMs = 3500
): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      const timeoutError = new Error(
        "Cloud Firestore SDK timed out before responding."
      ) as Error & { code?: string };
      timeoutError.code = "unavailable";
      reject(timeoutError);
    }, timeoutMs);

    operation
      .then((result) => {
        clearTimeout(timer);
        resolve(result);
      })
      .catch((error) => {
        clearTimeout(timer);
        reject(error);
      });
  });
}

/**
 * Resolves with the first operation that succeeds. If all reject, prefers
 * `permission-denied` so security rule failures are never masked.
 */
export function raceFirstSuccess<T>(operations: Promise<T>[]): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    if (operations.length === 0) {
      reject(new Error("No Firestore operations provided."));
      return;
    }

    let remaining = operations.length;
    let settled = false;
    let preferredError: unknown = null;

    operations.forEach((op) => {
      op.then((value) => {
        if (!settled) {
          settled = true;
          resolve(value);
        }
      }).catch((error) => {
        const code =
          typeof error === "object" && error !== null && "code" in error
            ? String((error as { code?: unknown }).code ?? "")
            : "";
        if (code === "permission-denied" || preferredError === null) {
          preferredError = error;
        }
        remaining -= 1;
        if (remaining === 0 && !settled) {
          settled = true;
          reject(preferredError);
        }
      });
    });
  });
}

export function createFirestoreRestError(status: number): Error & { code?: string } {
  const apiError = new Error(
    `Firestore request failed with status ${status}.`
  ) as Error & { code?: string };
  apiError.code = status === 403 ? "permission-denied" : "unavailable";
  return apiError;
}

export function isPermissionDeniedError(error: unknown): boolean {
  const errorCode =
    typeof error === "object" && error !== null && "code" in error
      ? String((error as { code?: unknown }).code ?? "")
      : "";
  return errorCode === "permission-denied";
}

function parseFirestoreRestValue(value: FirestoreRestValue | undefined): unknown {
  if (!value) return undefined;
  if ("stringValue" in value) return value.stringValue ?? "";
  if ("integerValue" in value) return Number(value.integerValue ?? 0);
  if ("doubleValue" in value) return Number(value.doubleValue ?? 0);
  if ("booleanValue" in value) return Boolean(value.booleanValue);
  if ("timestampValue" in value) return value.timestampValue ?? "";
  if ("nullValue" in value) return null;
  if ("arrayValue" in value) {
    return (value.arrayValue?.values ?? []).map((item) =>
      parseFirestoreRestValue(item)
    );
  }
  if ("mapValue" in value) {
    const result: Record<string, unknown> = {};
    const fields = value.mapValue?.fields ?? {};
    for (const [key, fieldValue] of Object.entries(fields)) {
      result[key] = parseFirestoreRestValue(fieldValue);
    }
    return result;
  }
  return undefined;
}

export function convertRestDocumentToRecord(
  restDoc: FirestoreRestDocument
): { id: string; data: Record<string, unknown> } {
  const fullPath = restDoc.name ?? "";
  const documentId = fullPath.split("/").pop() ?? "";
  const plainData: Record<string, unknown> = {};
  const fields = restDoc.fields ?? {};

  for (const [key, fieldValue] of Object.entries(fields)) {
    plainData[key] = parseFirestoreRestValue(fieldValue);
  }

  return { id: documentId, data: plainData };
}

export async function buildFirestoreRestHeaders(): Promise<Record<string, string>> {
  const headers: Record<string, string> = {
    Accept: "application/json",
  };

  try {
    if (auth.currentUser) {
      const idToken = await auth.currentUser.getIdToken();
      if (idToken) {
        headers.Authorization = `Bearer ${idToken}`;
      }
    }
  } catch {
    // Public reads can proceed without an auth token.
  }

  return headers;
}

/**
 * Fetches a single Firestore document via the official REST API.
 * Returns null if the document does not exist (HTTP 404).
 */
export async function fetchFirestoreDocViaRest(
  collectionName: string,
  documentId: string
): Promise<Record<string, unknown> | null> {
  const headers = await buildFirestoreRestHeaders();
  const docUrl = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    configuredFirebaseProjectId
  )}/databases/(default)/documents/${encodeURIComponent(
    collectionName
  )}/${encodeURIComponent(documentId)}?key=${encodeURIComponent(
    configuredFirebaseApiKey
  )}`;

  const response = await fetch(docUrl, { headers });
  if (response.status === 404) {
    return null;
  }
  if (!response.ok) {
    throw createFirestoreRestError(response.status);
  }

  const restDoc = (await response.json()) as FirestoreRestDocument;
  return convertRestDocumentToRecord(restDoc).data;
}
