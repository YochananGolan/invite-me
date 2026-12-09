import { he } from '../../i18n/he'
import { fulfillProviderResult } from './fulfill-provider-result'
import { legacyPaymentId, parseLegacyTranzilaResult } from './legacy-tranzila-result'

export async function sendTranzilaFrameResult(req, res, isFailurePage = false) {
  if (req.method !== 'POST' && req.method !== 'GET')
    return res.status(405).json({ error: 'Method not allowed' })

  const payload = req.method === 'POST' ? req.body : req.query
  const reference = parseLegacyTranzilaResult(payload)
  let status = isFailurePage ? 'failed' : 'pending'
  if (reference) {
    try {
      status = (await fulfillProviderResult(reference)) || 'pending'
    } catch {
      // Leave this payment open for the provider notification to finish.
    }
  }

  const message = JSON.stringify({
    success: status === 'success',
    error: status === 'failed',
    pending: status === 'pending',
    paymentId: reference?.paymentId ?? legacyPaymentId(payload) ?? undefined,
  })
  res.setHeader('Cache-Control', 'private, no-store')
  res.setHeader('Content-Type', 'text/html; charset=utf-8')
  res.setHeader('Content-Security-Policy', "default-src 'none'; script-src 'unsafe-inline'")
  const text =
    status === 'success'
      ? he.invitationSending.paymentTitle
      : status === 'failed'
        ? he.invitationSending.paymentFailed
        : he.invitationSending.paymentAwaitingConfirmation
  return res
    .status(200)
    .send(
      `<!doctype html><html lang="he" dir="rtl"><meta charset="utf-8"><title>Tranzila</title><body><p>${text}</p><script>window.parent.postMessage(${message},location.origin);</script></body></html>`,
    )
}
