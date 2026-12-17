/**
 * Shared Form Input Sanitizers & Validators
 *
 * Ensures consistent strict validation across Customer, Dealer, Checkout,
 * Profile, and Service forms (blocking numbers in name/city/state inputs,
 * enforcing 10-digit phone numbers, 6-digit pincodes, and valid emails).
 */

const DISALLOWED_NAME_CHARS_REGEX = /[0-9!@#$%^&*()_+=[\]{};:"\\|<>/?~`]/g;

/**
 * Removes digits and invalid punctuation from name/city/state inputs as the user types.
 */
export function sanitizeNameInput(value: string): string {
  return value.replace(DISALLOWED_NAME_CHARS_REGEX, "");
}

/**
 * Validates a person, city, or state name (required, >= 2 chars, no numbers).
 */
export function validatePersonName(
  value: string,
  fieldLabel = "Full name",
  required = true
): string | null {
  const trimmed = value.trim();
  if (!trimmed) {
    return required ? `${fieldLabel} is required.` : null;
  }
  if (/\d/.test(trimmed)) {
    return `${fieldLabel} cannot contain numbers.`;
  }
  if (DISALLOWED_NAME_CHARS_REGEX.test(trimmed)) {
    return `${fieldLabel} contains invalid characters.`;
  }
  if (trimmed.length < 2) {
    return `${fieldLabel} must be at least 2 characters.`;
  }
  return null;
}

/**
 * Keeps only digits up to 10 characters for mobile phone inputs.
 */
export function sanitizePhoneInput(value: string): string {
  return value.replace(/\D/g, "").slice(0, 10);
}

/**
 * Validates an Indian 10-digit mobile number.
 */
export function validatePhoneNumber(value: string): string | null {
  const digits = sanitizePhoneInput(value);
  if (digits.length !== 10) {
    return "Enter a valid 10-digit mobile number.";
  }
  return null;
}

/**
 * Keeps only digits up to 6 characters for pincode inputs.
 */
export function sanitizePincodeInput(value: string): string {
  return value.replace(/\D/g, "").slice(0, 6);
}

/**
 * Validates a 6-digit Indian postal pincode.
 */
export function validatePincode(
  value: string,
  required = true
): string | null {
  const trimmed = value.trim();
  if (!trimmed) {
    return required ? "Enter a valid 6-digit pincode." : null;
  }
  const digits = value.replace(/\D/g, "");
  if (digits.length !== 6) {
    return "Pincode must be 6 digits.";
  }
  return null;
}

/**
 * Validates email format.
 */
export function validateEmailAddress(value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
    return "Please enter a valid email address.";
  }
  return null;
}
