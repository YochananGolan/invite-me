const paymentIdPattern = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i

export function legacyPaymentId(payload: unknown): string | null {
  const id = payload && typeof payload === 'object' && 'pdesc' in payload ? payload.pdesc : null
  return typeof id === 'string' && paymentIdPattern.test(id) ? id : null
}

interface LegacyPaymentResult {
  paymentId: string
  index: string
  responseCode: string
  amount: number
  currency: string
  confirmationCode: string | null
}

/** Parse the existing iframe result. This validates shape, not provider authenticity. */
export function parseLegacyTranzilaResult(payload: unknown): LegacyPaymentResult | null {
  if (!payload || typeof payload !== 'object') return null
  const fields = payload as Record<string, unknown>
  const paymentId = legacyPaymentId(payload)
  const index = fields.index
  const result = fields.Response
  const sum = fields.sum
  const currency = fields.currency
  if (
    !paymentId ||
    (typeof index !== 'string' && typeof index !== 'number') ||
    !/^[1-9][0-9]{0,15}$/.test(String(index)) ||
    !Number.isSafeInteger(Number(index)) ||
    (typeof result !== 'string' && typeof result !== 'number') ||
    !/^(?:0|[0-9]{3})$/.test(String(result)) ||
    (typeof sum !== 'number' && typeof sum !== 'string') ||
    !/^[0-9]+(?:\.[0-9]{1,2})?$/.test(String(sum)) ||
    (currency !== '1' && currency !== 1)
  ) {
    return null
  }

  const code = fields.ConfirmationCode
  return {
    paymentId,
    index: String(index),
    responseCode: String(result).padStart(3, '0'),
    amount: Number(sum),
    currency: String(currency),
    confirmationCode: typeof code === 'string' || typeof code === 'number' ? String(code) : null,
  }
}
