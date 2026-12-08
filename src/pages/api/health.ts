import type { NextApiRequest, NextApiResponse } from 'next'

interface HealthResponse {
  status: 'ok'
  timestamp: string
}

/**
 * Lightweight health probe for the dev smoke and uptime checks. Builds no
 * client and touches no provider — a safe GET that just confirms the Pages
 * Router API is serving.
 */
export default function handler(
  req: NextApiRequest,
  res: NextApiResponse<HealthResponse | { error: string }>,
) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', ['GET'])
    return res.status(405).json({ error: 'Method not allowed' })
  }

  return res.status(200).json({ status: 'ok', timestamp: new Date().toISOString() })
}
