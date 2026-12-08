/**
 * Send invitation SMS to a list of guests via ActiveTrail.
 *
 * Transferred as-is with two contract-preserving adaptations:
 *  (a) the inline `SERVICE_ROLE_KEY || ANON_KEY` client is replaced by the
 *      shared service-role factory (fail-fast when the service key is missing);
 *  (b) SECURITY: the bearer/ownership guard runs BEFORE any send. Legacy began
 *      sending immediately on POST with no authentication; now the caller must
 *      present a valid bearer token, and when an eventId is supplied the event
 *      must belong to that user. Auth failures short-circuit before any SMS is
 *      dispatched and return the standard auth-failure response.
 */
import { createServiceRoleClient } from '../../lib/supabase/server'
import { hasSuccessfulPayment } from '../../lib/development/payment-access'
import { createAnonServerClient } from '../../lib/supabase/anon-server'
import { sendSmsToGuests } from '../../lib/activeTrailSms'

function normalizeSmsPhone(phone) {
  const cleaned = String(phone || '').replace(/\D/g, '')
  if (!cleaned) return null
  if (cleaned.startsWith('972')) return cleaned
  if (cleaned.startsWith('0') && cleaned.length === 10) return `972${cleaned.slice(1)}`
  return cleaned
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

function dedupeGuestsByPhone(guests = []) {
  const seenPhones = new Set()
  const uniqueGuests = []

  for (const guest of guests) {
    const normalizedPhone = normalizeSmsPhone(guest?.phone)
    if (!normalizedPhone || seenPhones.has(normalizedPhone)) continue
    seenPhones.add(normalizedPhone)
    uniqueGuests.push(guest)
  }

  return uniqueGuests
}

async function atomicIncrement(supabase, eventId, delta) {
  // 1) Try the dedicated RPC (truly atomic at DB level)
  const { data: rpcResult, error: rpcErr } = await supabase.rpc('increment_event_messages_sent', {
    p_event_id: eventId,
    p_delta: delta,
  })

  if (!rpcErr && typeof rpcResult === 'number') {
    return rpcResult
  }

  // 2) Optimistic-locking fallback: read current, write with WHERE check, retry on conflict
  for (let attempt = 0; attempt < 5; attempt++) {
    const { data: evRow } = await supabase
      .from('events')
      .select('messages_sent_count')
      .eq('id', eventId)
      .single()

    const current = evRow?.messages_sent_count ?? 0
    const newCount = current + delta

    // Only update if the DB value still matches what we read (optimistic lock)
    const { data: updated } = await supabase
      .from('events')
      .update({ messages_sent_count: newCount })
      .eq('id', eventId)
      .eq('messages_sent_count', current)
      .select('messages_sent_count')
      .single()

    if (updated && typeof updated.messages_sent_count === 'number') {
      return updated.messages_sent_count
    }

    // Another request changed the value between our read and write; wait briefly and retry
    await new Promise((r) => setTimeout(r, 100 * (attempt + 1)))
  }

  // All retries failed; force-write as last resort
  const { data: evRow } = await supabase
    .from('events')
    .select('messages_sent_count')
    .eq('id', eventId)
    .single()
  const current = evRow?.messages_sent_count ?? 0
  const newCount = current + delta
  await supabase.from('events').update({ messages_sent_count: newCount }).eq('id', eventId)
  return newCount
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' })
  }

  const { guests, message, eventId } = req.body || {}

  if (!guests || !Array.isArray(guests) || guests.length === 0) {
    return res.status(400).json({ error: 'Missing guests array' })
  }

  if (!message) {
    return res.status(400).json({ error: 'Missing message' })
  }

  // SECURITY: authenticate (and when eventId is given, authorize) BEFORE any send.
  const accessToken = getBearerToken(req)
  if (!accessToken) {
    return res.status(401).json({ error: 'Unauthorized: missing access token' })
  }

  let serviceClient
  try {
    serviceClient = createServiceRoleClient()
  } catch (e) {
    console.error('send-sms: Supabase not configured', e?.message || e)
    return res.status(500).json({ error: 'Server not configured' })
  }

  let authUser
  try {
    const authClient = createAnonServerClient({ Authorization: `Bearer ${accessToken}` })
    const {
      data: { user },
      error: userError,
    } = await authClient.auth.getUser(accessToken)
    if (userError || !user) {
      return res.status(401).json({ error: 'Unauthorized: invalid access token' })
    }
    authUser = user
  } catch (e) {
    console.error('send-sms: auth verification failed', e?.message || e)
    return res.status(401).json({ error: 'Unauthorized: invalid access token' })
  }

  if (eventId) {
    const { data: ownedEvent, error: ownershipError } = await serviceClient
      .from('events')
      .select('id,event_details,allowed_guests,messages_sent_count')
      .eq('id', eventId)
      .eq('user_id', authUser.id)
      .maybeSingle()
    if (ownershipError) {
      return res.status(500).json({ error: 'Failed to validate event ownership' })
    }
    if (!ownedEvent) {
      return res.status(403).json({ error: 'Forbidden: event does not belong to current user' })
    }
    if (ownedEvent.event_details?.checkout_required === true) {
      if (!(await hasSuccessfulPayment(serviceClient, eventId, authUser.id)))
        return res.status(402).json({ error: 'Payment required' })
      const uniqueGuests = dedupeGuestsByPhone(guests)
      const ids = uniqueGuests.map((guest) => guest.id)
      if (
        ids.some((id) => typeof id !== 'string') ||
        (ownedEvent.messages_sent_count || 0) + uniqueGuests.length >
          (ownedEvent.allowed_guests || 0)
      ) {
        return res.status(400).json({ error: 'Guest selection exceeds paid plan' })
      }
      const { data: ownedGuests, error: guestError } = await serviceClient
        .from('invited_guests')
        .select('id,phone')
        .eq('event_id', eventId)
        .in('id', ids)
      if (
        guestError ||
        ownedGuests?.length !== ids.length ||
        ownedGuests.some(
          (guest) =>
            !uniqueGuests.some(
              (selected) =>
                selected.id === guest.id &&
                normalizeSmsPhone(selected.phone) === normalizeSmsPhone(guest.phone),
            ),
        )
      ) {
        return res.status(403).json({ error: 'Guests do not belong to event' })
      }
    }
  }

  try {
    const uniqueGuests = dedupeGuestsByPhone(guests)
    const skippedDuplicates = guests.length - uniqueGuests.length
    const { sent, failed, results, errors } = await sendSmsToGuests(
      uniqueGuests,
      message,
      'Invitation SMS',
    )

    let updatedMessagesSentCount = null

    if (sent > 0 && eventId) {
      try {
        const sentGuestIds = results.map((result) => result?.guest?.id).filter(Boolean)
        if (sentGuestIds.length > 0) {
          await serviceClient
            .from('invited_guests')
            .update({ invitation_channel: 'sms' })
            .in('id', sentGuestIds)
        }
        updatedMessagesSentCount = await atomicIncrement(serviceClient, eventId, sent)
      } catch (dbErr) {
        console.error('send-sms: failed to update messages_sent_count', dbErr)
      }
    }

    return res.status(200).json({
      success: failed === 0,
      sent,
      failed,
      skippedDuplicates,
      results,
      errors,
      updatedMessagesSentCount,
    })
  } catch (err) {
    console.error('send-sms error:', err)
    const msg = err.message || 'Failed to send SMS'
    return res.status(500).json({
      error: msg,
      details: msg.includes('ACTIVETRAIL')
        ? 'הגדר ACTIVETRAIL_API_KEY ב-.env.local או ב-Vercel'
        : undefined,
    })
  }
}
