/**
 * Archives events whose calendar date is before today (Asia/Jerusalem).
 * Vercel Cron + optional manual POST with CRON_SECRET.
 *
 * Transferred as-is except the inline supabase client: the legacy
 * `SERVICE_ROLE_KEY || ANON_KEY` fallback is dropped in favor of the shared
 * service-role factory (fail-fast when the service key is missing).
 */
import { createServiceRoleClient } from '../../lib/supabase/server'
import { archiveEndedEvents } from '../../domain/archiveEndedEvents'

export default async function handler(req, res) {
  if (req.method !== 'GET' && req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' })
  }

  const authHeader = req.headers.authorization || ''
  const cronSecret = process.env.CRON_SECRET
  if (cronSecret && authHeader !== `Bearer ${cronSecret}`) {
    return res.status(401).json({ error: 'Unauthorized' })
  }

  let supabase
  try {
    supabase = createServiceRoleClient()
  } catch (e) {
    console.error('archive-ended-events: Supabase not configured', e?.message || e)
    return res.status(500).json({ error: 'Supabase not configured' })
  }

  try {
    const result = await archiveEndedEvents(supabase)
    return res.status(200).json({ ok: true, ...result })
  } catch (e) {
    console.error('archive-ended-events failed', e)
    return res.status(500).json({ error: 'Failed to archive ended events' })
  }
}
