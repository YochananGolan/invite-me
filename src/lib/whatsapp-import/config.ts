import { timingSafeEqual } from 'node:crypto'

export function importConfig(): { instance: string; botPhone: string } | null {
  const instance = process.env.GREENAPI_ID_INSTANCE ?? ''
  const botPhone = (process.env.WHATSAPP_IMPORT_BOT_PHONE ?? '').replace(/\D/g, '')
  if (
    process.env.WHATSAPP_GUEST_IMPORT_ENABLED !== 'true' ||
    !/^\d{1,30}$/.test(instance) ||
    !/^\d{8,15}$/.test(botPhone) ||
    !process.env.GREENAPI_WEBHOOK_SECRET ||
    !process.env.GREENAPI_URL ||
    !process.env.GREENAPI_TOKEN
  )
    return null
  return { instance, botPhone }
}

export function secretMatches(actual: unknown, expected: string | undefined): boolean {
  if (!expected || typeof actual !== 'string') return false
  const a = Buffer.from(actual),
    b = Buffer.from(expected)
  return a.length === b.length && timingSafeEqual(a, b)
}

export function isWebhookAuthorized(authorization: unknown, queryToken: unknown): boolean {
  const secret = process.env.GREENAPI_WEBHOOK_SECRET
  const token = typeof authorization === 'string' ? /^Bearer (.+)$/i.exec(authorization)?.[1] : null
  return secretMatches(token, secret) || secretMatches(queryToken, secret)
}
