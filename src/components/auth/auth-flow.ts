/**
 * Client-side state-machine vocabulary for the phone/Google/OTP/full-name auth
 * screens (M1 auth-screens). These enums keep the flow free of magic strings;
 * the orchestrator (`auth-modal.tsx`) owns the actual transitions.
 *
 * This is the SCREENS + CLIENT-FLOW layer only. No provider logic lives here —
 * the real Supabase auth (phone OTP, Google/Facebook OAuth) lives in the single
 * authority `src/services/auth/auth-store.ts`.
 */

/** Which authentication intent the entry panel is showing. */
export enum AuthTab {
  Register = 'register',
  SignIn = 'signIn',
}

/** Which step of the flow is on screen. */
export enum AuthStep {
  /** Phone number + Google entry panel. */
  Entry = 'entry',
  /** 6-digit SMS code entry. */
  Otp = 'otp',
  /** Full-name capture (register only). */
  FullName = 'fullName',
}

/** Number of digits in the SMS one-time code. */
export const OTP_LENGTH = 6

/**
 * Permissive Israeli mobile check used only for client-side UX gating (not a
 * security control). Accepts an optional leading 0 then 5X plus 8 digits, after
 * non-digits are stripped by the caller.
 */
export const PHONE_PATTERN = /^0?5\d{8}$/

/** Strip spaces, dashes and parentheses so validation sees digits only. */
export function normalizePhone(raw: string): string {
  return raw.replace(/[\s()-]/g, '')
}

/** True when the phone passes the permissive client-side format check. */
export function isValidPhone(raw: string): boolean {
  return PHONE_PATTERN.test(normalizePhone(raw))
}

/** True when the OTP has exactly OTP_LENGTH digits. */
export function isCompleteOtp(code: string): boolean {
  return new RegExp(`^\\d{${OTP_LENGTH}}$`).test(code)
}

/** True when a full name has non-whitespace content. */
export function isValidFullName(name: string): boolean {
  return name.trim().length > 0
}
