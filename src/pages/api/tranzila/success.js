import { fulfillProviderResult } from '../../../lib/payment/fulfill-provider-result'

export default async function handler(req, res) {
  if (req.method !== 'POST' && req.method !== 'GET')
    return res.status(405).json({ error: 'Method not allowed' })
  // Legacy activates the package from the iframe result, without waiting for Notify.
  // Persistence stays server-side because billing columns are protected in this database.
  let result
  try {
    const payload = (req.method === 'POST' ? req.body : req.query) || {}
    // Legacy's success page also supports terminals that omit Response on redirect.
    result = await fulfillProviderResult({ ...payload, Response: payload.Response ?? '000' })
  } catch {
    result = { success: false }
  }
  res.setHeader('Cache-Control', 'private, no-store')
  res.setHeader('Content-Type', 'text/html; charset=utf-8')
  res.setHeader('Content-Security-Policy', "default-src 'none'; script-src 'unsafe-inline'")
  const message = JSON.stringify({ ...result, error: !result.success })
  return res
    .status(200)
    .send(
      '<!doctype html><html lang="he" dir="rtl"><meta charset="utf-8"><title>Tranzila</title><body><script>window.parent.postMessage(' +
        message +
        ',location.origin)</script></body></html>',
    )
}
