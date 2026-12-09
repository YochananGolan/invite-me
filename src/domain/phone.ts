/**
 * Phone-number helpers (pure domain logic).
 *
 * Supabase phone auth (`signInWithOtp` / `verifyOtp`) requires the number in
 * E.164 form (`+<country><subscriber>`). The product targets Israeli mobile
 * numbers, which users type locally as `05X-XXXXXXX` (a leading 0 + a 9-digit
 * national number). This converts that local form to E.164 for Israel (+972),
 * dropping the trunk `0`.
 *
 * This is intentionally narrow: it handles the Israeli mobile shape the auth
 * UI accepts (`PHONE_PATTERN` in auth-flow.ts). A number already in `+972…`
 * form is returned normalized (digits only, re-prefixed). It is NOT a general
 * libphonenumber replacement — the client-side `isValidPhone` gate runs first.
 */

/** Israel country calling code in E.164 (no plus). */
const IL_COUNTRY_CODE = '972'

/** Strip everything except digits and a single leading plus. */
function digitsOnly(raw: string): string {
  return raw.replace(/[^\d]/g, '')
}

/**
 * Convert an Israeli mobile number to E.164 (`+972…`).
 *
 * Accepts the local form (`0501234567`, with or without spaces/dashes/parens)
 * and the already-international forms (`972501234567`, `+972501234567`). Returns
 * the `+972…` string. Does not validate length beyond stripping the trunk 0 —
 * callers gate format with `isValidPhone` first.
 */
export function toE164Israel(raw: string): string {
  const digits = digitsOnly(raw)

  // Already has the country code (with or without the + the user may have typed).
  if (digits.startsWith(IL_COUNTRY_CODE)) {
    return `+${digits}`
  }

  // Local trunk form: a leading 0 is the national trunk prefix — drop it.
  const national = digits.startsWith('0') ? digits.slice(1) : digits
  return `+${IL_COUNTRY_CODE}${national}`
}
