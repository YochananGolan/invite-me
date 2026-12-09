import { fulfillProviderResult } from '../../../lib/payment/fulfill-provider-result'
import { parseLegacyTranzilaResult } from '../../../lib/payment/legacy-tranzila-result'

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'private, no-store')
  if (req.method !== 'GET' && req.method !== 'POST')
    return res.status(405).send('Method not allowed')
  const reference = parseLegacyTranzilaResult(req.method === 'POST' ? req.body : req.query)
  if (!reference) return res.status(400).send('Invalid payment reference')
  try {
    const status = await fulfillProviderResult(reference)
    if (!status) return res.status(404).send('Unknown payment')
    if (status === 'pending') return res.status(503).send('Awaiting payment confirmation')
    return res.status(200).send('OK')
  } catch {
    return res.status(503).send('Awaiting payment confirmation')
  }
}
