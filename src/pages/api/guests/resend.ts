import type { NextApiRequest, NextApiResponse } from 'next'
import { createAnonServerClient } from '@/lib/supabase/anon-server'
import { createServiceRoleClient } from '@/lib/supabase/server'
import {
  buildGuestMessage,
  parseEventDetails,
  sendGuestWhatsAppInvitation,
} from '@/lib/sendEventWhatsAppInvites'
import { sendSmsToGuests } from '@/lib/activeTrailSms'
import { MAX_RESEND_GUESTS } from '@/domain/guest-resend'
import { hasPaidEventPackage } from '@/lib/development/payment-access'
import { isProviderTestModeEnabled } from '@/lib/development/provider-test-mode'

export const config = { maxDuration: 300 }
const UUID = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i
interface Target {
  id: string
  channel: 'sms' | 'whatsapp'
}

export default async function handler(req: NextApiRequest, res: NextApiResponse): Promise<void> {
  res.setHeader('Cache-Control', 'private, no-store')
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST')
    res.status(405).end()
    return
  }
  const token = /^Bearer (.+)$/i.exec(req.headers.authorization ?? '')?.[1]
  if (!token) {
    res.status(401).json({ code: 'UNAUTHORIZED' })
    return
  }
  const { eventId, operationId, guestIds, fallbackChannel = 'whatsapp' } = req.body ?? {}
  if (
    typeof eventId !== 'string' ||
    !['sms', 'whatsapp'].includes(fallbackChannel) ||
    !UUID.test(eventId) ||
    typeof operationId !== 'string' ||
    !UUID.test(operationId) ||
    !Array.isArray(guestIds) ||
    guestIds.length < 1 ||
    guestIds.length > MAX_RESEND_GUESTS ||
    guestIds.some((id) => typeof id !== 'string' || !UUID.test(id)) ||
    new Set(guestIds).size !== guestIds.length
  ) {
    res.status(400).json({ code: 'INVALID_SELECTION' })
    return
  }
  try {
    const auth = await createAnonServerClient().auth.getUser(token)
    if (auth.error || !auth.data.user) {
      res.status(401).json({ code: 'UNAUTHORIZED' })
      return
    }
    const owner = auth.data.user.id
    const db = createServiceRoleClient()
    const accessEvent = await db
      .from('events')
      .select('event_details,selected_plan,allowed_guests')
      .eq('id', eventId)
      .eq('user_id', owner)
      .maybeSingle()
    if (accessEvent.error || !accessEvent.data) {
      res.status(403).json({ code: 'EVENT_UNAVAILABLE' })
      return
    }
    if (
      accessEvent.data.event_details?.checkout_required === true &&
      !hasPaidEventPackage(accessEvent.data)
    ) {
      res.status(402).json({ code: 'PAYMENT_REQUIRED' })
      return
    }
    const claim = await db.rpc('reserve_guest_resend', {
      p_owner: owner,
      p_event: eventId,
      p_operation: operationId,
      p_guests: [...guestIds].sort(),
      p_channel: fallbackChannel,
    })
    if (claim.error) {
      const code =
        claim.error.message === 'PAYMENT_REQUIRED'
          ? 'PAYMENT_REQUIRED'
          : claim.error.message === 'PREVIOUS_SEND_UNCERTAIN'
            ? 'PREVIOUS_SEND_UNCERTAIN'
            : 'RESEND_UNAVAILABLE'
      res
        .status(claim.error.code === '42501' ? 403 : code === 'PAYMENT_REQUIRED' ? 402 : 503)
        .json({ code })
      return
    }
    if (claim.data.quotaExceeded) {
      res.status(409).json({ code: 'MESSAGE_QUOTA_EXCEEDED', remaining: claim.data.remaining })
      return
    }
    if (!claim.data.claimed) {
      res.status(200).json({
        state: claim.data.state,
        ...(claim.data.result ?? {}),
        remaining: claim.data.remaining,
      })
      return
    }
    const targets: Target[] = claim.data.targets
    const [event, guests] = await Promise.all([
      db
        .from('events')
        .select('id,event_type,event_details,invitation_path')
        .eq('id', eventId)
        .eq('user_id', owner)
        .single(),
      db
        .from('invited_guests')
        .select('id,first_name,last_name,phone')
        .eq('event_id', eventId)
        .in('id', guestIds),
    ])
    // Once reserved, unknown DB/provider outcomes are held, never blindly replayed.
    if (event.error || !event.data || guests.error) {
      res.status(503).json({ code: 'PREVIOUS_SEND_UNCERTAIN' })
      return
    }
    const result = {
      sent: 0,
      failed: 0,
      unknown: 0,
      sentIds: [] as string[],
      failedIds: [] as string[],
      unknownIds: [] as string[],
    }
    for (const target of targets) {
      const guest = guests.data?.find((row) => row.id === target.id)
      let outcome: 'sent' | 'failed' | 'unknown' = 'unknown'
      if (!guest) outcome = 'failed'
      else
        try {
          const eventDetails = parseEventDetails(event.data.event_details, { redactLogs: true })
          if (target.channel === 'whatsapp') {
            const sent = await sendGuestWhatsAppInvitation(db, {
              guest,
              event: event.data,
              eventDetails,
              singleAttempt: true,
              redactLogs: true,
            })
            const status = Number(sent.status)
            outcome = sent.ok
              ? 'sent'
              : ['config_error', 'invalid_phone', 'invalid_image'].includes(String(sent.status)) ||
                  (status >= 400 && status < 500 && status !== 408)
                ? 'failed'
                : 'unknown'
          } else {
            if (!process.env.ACTIVETRAIL_API_KEY && !isProviderTestModeEnabled('sms')) {
              result.failed++
              result.failedIds.push(target.id)
              continue
            }
            const message = buildGuestMessage({
              guest,
              eventType: event.data.event_type,
              eventDetails,
              eventId,
            })
            const sent = await sendSmsToGuests([guest], message, 'Invitation resend', {
              redactLogs: true,
              timeoutMs: 15_000,
            })
            const status = sent.errors[0]?.status
            outcome =
              sent.sent === 1
                ? 'sent'
                : status >= 400 && status < 500 && status !== 408
                  ? 'failed'
                  : 'unknown'
          }
        } catch {
          /* No automatic retry after an ambiguous provider result. */
        }
      result[outcome]++
      result[`${outcome}Ids`].push(target.id)
    }
    const finish = await db.rpc('finish_guest_resend', {
      p_owner: owner,
      p_event: eventId,
      p_operation: operationId,
      p_result: result,
    })
    if (finish.error) {
      res.status(503).json({ code: 'PREVIOUS_SEND_UNCERTAIN' })
      return
    }
    for (const channel of ['sms', 'whatsapp'] as const) {
      const ids = targets
        .filter((target) => target.channel === channel && result.sentIds.includes(target.id))
        .map((target) => target.id)
      if (ids.length)
        await db
          .from('invited_guests')
          .update({ invitation_channel: channel })
          .eq('event_id', eventId)
          .in('id', ids)
          .is('invitation_channel', null)
    }
    res.status(200).json({ state: 'complete', ...result, remaining: finish.data })
  } catch {
    res.status(503).json({ code: 'RESEND_UNAVAILABLE' })
  }
}
