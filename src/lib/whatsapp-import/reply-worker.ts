import { randomUUID } from 'node:crypto'
import type { NextApiRequest, NextApiResponse } from 'next'
import { createServiceRoleClient } from '@/lib/supabase/server'
import { getWhatsAppProvider, sendWhatsAppTextMessage } from '@/lib/whatsappClient'
import { importConfig, secretMatches } from './config'
import { importReply, type ImportOutcome } from './replies'

/** No automatic retry of a claimed reply: a crash/timeout may have sent it already. */
export async function sendNextImportReply(): Promise<boolean> {
  const config = importConfig()
  if (
    !config ||
    process.env.WHATSAPP_GUEST_IMPORT_REPLIES_ENABLED !== 'true' ||
    !['greenapi', 'test'].includes(getWhatsAppProvider() ?? '')
  )
    return false
  const client = createServiceRoleClient(),
    claim = randomUUID()
  const { data: op, error } = await client.rpc('wa_import_claim_reply', {
    p_instance: config.instance,
    p_claim: claim,
  })
  if (error) throw new Error('REPLY_STORE_UNAVAILABLE')
  if (!op) return false
  let providerId: string | null = null
  try {
    const sent = await sendWhatsAppTextMessage({
      to: op.sender.replace(/@c\.us$/, ''),
      body: importReply(op.result as ImportOutcome),
      singleAttempt: true,
      redactLogs: true,
    })
    if (sent.ok && typeof sent.providerMessageId === 'string') providerId = sent.providerMessageId
  } catch {
    /* The provider may have received the request; do not retry it. */
  }
  // A failed finalization leaves 'sending', which is intentionally not reclaimed.
  const { error: finishError } = await client.rpc('wa_import_finish_reply', {
    p_instance: config.instance,
    p_message: op.messageId,
    p_claim: claim,
    p_provider_id: providerId,
  })
  if (finishError) throw new Error('REPLY_RESULT_UNKNOWN')
  return true
}

/** Optional operator recovery of still-pending replies; never resends unknown outcomes. */
export async function drainImportReply(req: NextApiRequest, res: NextApiResponse): Promise<void> {
  res.setHeader('Cache-Control', 'private, no-store')
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST')
    res.status(405).end()
    return
  }
  if (
    !secretMatches(
      req.headers.authorization,
      process.env.CRON_SECRET ? `Bearer ${process.env.CRON_SECRET}` : undefined,
    )
  ) {
    res.status(401).json({ code: 'UNAUTHORIZED' })
    return
  }
  try {
    res.status(200).json({ processed: await sendNextImportReply() })
  } catch {
    res.status(503).json({ code: 'REPLY_UNAVAILABLE' })
  }
}
