/** Shared by browser guest entry and the server-side WhatsApp importer. */
export function normalizeGuestPhone(phone: string): string {
  const digits = phone.replace(/\D/g, '')
  if (/^972\d{9}$/.test(digits)) return `0${digits.slice(3)}`
  return digits.length === 9 && digits.startsWith('5') ? `0${digits}` : digits
}

export function isValidGuestPhone(phone: string): boolean {
  return /^0\d{9}$/.test(normalizeGuestPhone(phone))
}
