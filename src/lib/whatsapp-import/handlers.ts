import type { NextApiRequest, NextApiResponse } from 'next'
import { createAnonServerClient } from '@/lib/supabase/anon-server'
import { createServiceRoleClient } from '@/lib/supabase/server'
import { importConfig, isWebhookAuthorized } from './config'
import { parseIncomingImport } from './contact-parser'
import { sendNextImportReply } from './reply-worker'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export async function manageImport(req: NextApiRequest, res: NextApiResponse): Promise<void> {
  res.setHeader('Cache-Control', 'private, no-store')
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST')
    res.status(405).end()
    return
  }
  const config = importConfig()
  if (!config) {
    res.status(503).json({ code: 'IMPORT_UNAVAILABLE' })
    return
  }
  const token = /^Bearer (.+)$/i.exec(req.headers.authorization ?? '')?.[1]
  if (!token) {
    res.status(401).json({ code: 'UNAUTHORIZED' })
    return
  }
  const { eventId, action } = req.body ?? {}
  if (
    typeof eventId !== 'string' ||
    !UUID.test(eventId) ||
    !['connect', 'status', 'disconnect'].includes(action)
  ) {
    res.status(400).json({ code: 'INVALID_REQUEST' })
    return
  }
  try {
    const auth = createAnonServerClient({ Authorization: `Bearer ${token}` })
    const { data, error } = await auth.auth.getUser(token)
    if (error || !data.user) {
      res.status(401).json({ code: 'UNAUTHORIZED' })
      return
    }
    const client = createServiceRoleClient()
    // Auth's confirmed phone is authoritative; profile metadata and request phones are not.
    const phone = data.user.phone?.replace(/^\+/, '')
    const hasVerifiedPhone = Boolean(
      data.user.phone_confirmed_at && phone && /^9725\d{8}$/.test(phone),
    )
    const { data: result, error: failure } = await client.rpc(
      action === 'connect' && hasVerifiedPhone ? 'wa_import_bind_phone' : 'wa_import_manage',
      action === 'connect' && hasVerifiedPhone
        ? {
            p_owner: data.user.id,
            p_event: eventId,
            p_instance: config.instance,
            p_sender: phone + '@c.us',
          }
        : {
            p_owner: data.user.id,
            p_event: eventId,
            p_instance: config.instance,
            p_action: action === 'connect' ? 'status' : action,
            p_hash: null,
          },
    )
    if (failure) {
      res.status(failure.code === '42501' ? 403 : 503).json({ code: 'IMPORT_UNAVAILABLE' })
      return
    }
    if (action === 'connect' && hasVerifiedPhone) {
      // Delivery failure must not undo an already committed binding.
      try {
        await sendNextImportReply()
      } catch {
        /* Pending reply can be drained later. */
      }
    }
    res.status(200).json({
      ...result,
      ...(action === 'connect'
        ? hasVerifiedPhone
          ? { connectUrl: 'https://wa.me/' + config.botPhone, expiresInSeconds: 86400 }
          : { requiresPhone: true }
        : {}),
    })
  } catch {
    res.status(503).json({ code: 'IMPORT_UNAVAILABLE' })
  }
}

export async function receiveImport(req: NextApiRequest, res: NextApiResponse): Promise<void> {
  res.setHeader('Cache-Control', 'private, no-store')
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST')
    res.status(405).end()
    return
  }
  if (!isWebhookAuthorized(req.headers.authorization, req.query.token)) {
    res.status(401).json({ code: 'UNAUTHORIZED' })
    return
  }
  // Preserve acknowledgements for non-import events and deliberately disabled intake.
  // A disabled feature must not fill the provider's webhook retry queue.
  if (
    req.body?.typeWebhook !== 'incomingMessageReceived' ||
    process.env.WHATSAPP_GUEST_IMPORT_ENABLED !== 'true'
  ) {
    res.status(200).json({ received: true, ignored: true })
    return
  }
  const config = importConfig()
  if (!config) {
    res.status(503).json({ code: 'IMPORT_UNAVAILABLE' })
    return
  }
  let message
  try {
    message = parseIncomingImport(req.body, config.instance)
  } catch {
    res.status(400).json({ code: 'INVALID_MESSAGE' })
    return
  }
  if (!message) {
    res.status(200).json({ received: true })
    return
  }
  // Reject future timestamps before they can poison a session's ordering watermark.
  if (message.timestamp > Math.floor(Date.now() / 1000) + 300) {
    res.status(400).json({ code: 'INVALID_TIMESTAMP' })
    return
  }
  // Retired bearer links cannot override the confirmed-phone binding.
  if (message.command.kind === 'connect') {
    res.status(200).json({ received: true, ignored: true })
    return
  }
  try {
    const { error } = await createServiceRoleClient().rpc('wa_import_receive', {
      p_instance: message.instance,
      p_message: message.messageId,
      p_sender: message.sender,
      p_timestamp: message.timestamp,
      p_command: message.command,
    })
    // No success acknowledgement before the atomic DB operation committed.
    if (error) {
      res.status(error.message === 'RATE_LIMIT' ? 429 : 503).json({ code: 'IMPORT_RETRY' })
      return
    }
    // Intake is already durable. Sending a confirmation cannot roll back guests.
    try {
      await sendNextImportReply()
    } catch {
      /* Pending/unknown state is retained for operators. */
    }
    res.status(200).json({ received: true })
  } catch {
    res.status(503).json({ code: 'IMPORT_RETRY' })
  }
}
