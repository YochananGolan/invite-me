/**
 * Send WhatsApp event invitations (spec 16–17, 31). Bearer auth + event-owner
 * check + per-recipient results + message counter.
 *
 * Transferred as-is except the two inline supabase clients are rewired to the
 * shared factories at their existing privilege level: the anon bearer-auth
 * client -> anon-server.ts (server-side, no-session anon), the service-role
 * ownership/counter client -> server.ts. The up-front all-keys-required guard
 * is preserved. No real sends happen in this migration.
 */
import { createServiceRoleClient } from '../../../lib/supabase/server'
import { createAnonServerClient } from '../../../lib/supabase/anon-server'
import { sendEventWhatsAppInvites } from '../../../lib/sendEventWhatsAppInvites'
import { hasSuccessfulPayment } from '../../../lib/development/payment-access'

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL
const SUPABASE_SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY
const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
export const config = { maxDuration: 300 }

function ensureSupabaseConfigured(res) {
  if (!SUPABASE_URL || !SUPABASE_SERVICE_KEY || !SUPABASE_ANON_KEY) {
    res.status(500).json({
      error:
        'Supabase configuration is missing (check SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY and NEXT_PUBLIC_SUPABASE_ANON_KEY).',
    })
    return false
  }
  return true
}

function getBearerToken(req) {
  const header = req.headers?.authorization
  if (!header || typeof header !== 'string') return null
  const [scheme, token] = header.split(' ')
  if (!scheme || !token) return null
  if (scheme.toLowerCase() !== 'bearer') return null
  const trimmed = token.trim()
  return trimmed || null
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', ['POST'])
    return res.status(405).json({ error: 'Method not allowed' })
  }

  if (!ensureSupabaseConfigured(res)) {
    return
  }

  const { eventId, guestId, guestIds } = req.body || {}
  const accessToken = getBearerToken(req)
  if (!accessToken) {
    return res.status(401).json({ error: 'Unauthorized: missing access token' })
  }

  const authClient = createAnonServerClient({ Authorization: `Bearer ${accessToken}` })
  const {
    data: { user },
    error: userError,
  } = await authClient.auth.getUser(accessToken)
  if (userError || !user) {
    return res.status(401).json({ error: 'Unauthorized: invalid access token' })
  }

  if (!eventId) {
    return res.status(400).json({ error: 'eventId is required' })
  }

  const supabase = createServiceRoleClient()
  const { data: ownedEvent, error: ownershipError } = await supabase
    .from('events')
    .select('id,event_details,allowed_guests,messages_sent_count')
    .eq('id', eventId)
    .eq('user_id', user.id)
    .maybeSingle()
  if (ownershipError) {
    return res.status(500).json({ error: 'Failed to validate event ownership' })
  }
  if (!ownedEvent) {
    return res.status(403).json({ error: 'Forbidden: event does not belong to current user' })
  }
  if (ownedEvent.event_details?.checkout_required === true) {
    if (!(await hasSuccessfulPayment(supabase, eventId, user.id)))
      return res.status(402).json({ error: 'Payment required' })
    if (
      !Array.isArray(guestIds) ||
      guestIds.length === 0 ||
      (ownedEvent.messages_sent_count || 0) + new Set(guestIds).size >
        (ownedEvent.allowed_guests || 0)
    ) {
      return res.status(400).json({ error: 'Guest selection exceeds paid plan' })
    }
    const { data: ownedGuests, error: guestError } = await supabase
      .from('invited_guests')
      .select('id')
      .eq('event_id', eventId)
      .in('id', guestIds)
    if (guestError || ownedGuests?.length !== new Set(guestIds).size) {
      return res.status(403).json({ error: 'Guests do not belong to event' })
    }
  }

  const outcome = await sendEventWhatsAppInvites(supabase, {
    eventId,
    guestId,
    guestIds:
      ownedEvent.event_details?.checkout_required === true ? [...new Set(guestIds)] : guestIds,
    skipMessageCountIncrement: false,
  })

  return res.status(outcome.statusCode).json(outcome.body)
}
