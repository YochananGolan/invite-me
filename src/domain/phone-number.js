/** Shared pure normalization; safe for browser statistics and provider adapters. */
export function normalizePhoneNumber(phone) {
  if (!phone && phone !== 0) return null
  const cleaned = String(phone).replace(/\D/g, '')
  if (!cleaned) return null
  if (cleaned.startsWith('972')) return cleaned
  if (cleaned.startsWith('0') && cleaned.length === 10) return `972${cleaned.slice(1)}`
  return cleaned
}
