import { fulfillProviderResult } from '../../../lib/payment/fulfill-provider-result'

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'private, no-store')
  if (req.method !== 'GET' && req.method !== 'POST')
    return res.status(405).json({ error: 'Method not allowed' })
  try {
    await fulfillProviderResult((req.method === 'POST' ? req.body : req.query) || {})
    return res.status(200).send('OK')
  } catch {
    return res.status(500).send('ERROR')
  }
}
