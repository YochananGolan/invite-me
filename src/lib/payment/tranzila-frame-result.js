import { he } from '../../i18n/he'
import { fulfillProviderResult, getTranzilaPaymentReference } from './fulfill-provider-result'

export async function sendTranzilaFrameResult(req, res) {
  if (req.method !== 'POST' && req.method !== 'GET')
    return res.status(405).json({ error: 'Method not allowed' })

  const reference = getTranzilaPaymentReference(req.method === 'POST' ? req.body : req.query)
  let status = 'pending'
  if (reference) {
    try {
      status = (await fulfillProviderResult(reference)) || 'pending'
    } catch {
      // An unavailable report or database must leave the order unconfirmed.
    }
  }

  const attempts = Number(req.query?.attempt)
  const attempt = Number.isSafeInteger(attempts) && attempts >= 0 ? attempts : 0
  const retry =
    status === 'pending' && reference?.index != null && attempt < 6
      ? '/api/tranzila/success?' +
        new URLSearchParams({
          pdesc: reference.paymentId,
          index: String(reference.index),
          attempt: String(attempt + 1),
        })
      : null
  const message = JSON.stringify({
    success: status === 'success',
    error: status === 'failed',
    pending: status === 'pending',
    paymentId: reference?.paymentId,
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
  const retryScript = retry
    ? `setTimeout(() => location.replace(${JSON.stringify(retry)}), 10000)`
    : ''
  return res
    .status(200)
    .send(
      `<!doctype html><html lang="he" dir="rtl"><meta charset="utf-8"><title>Tranzila</title><body><p>${text}</p><script>window.parent.postMessage(${message},location.origin);${retryScript}</script></body></html>`,
    )
}
