import { Webhook } from 'standardwebhooks'

const ACTIVE_TRAIL_SMS_URL = 'https://webapi.mymarketing.co.il/api/smscampaign/OperationalMessage'
const ACTIVE_TRAIL_TIMEOUT_MS = 3000
const MAX_HOOK_BODY_BYTES = 20 * 1024
const HOOK_SECRET_PREFIX = 'v1,whsec_'

export type SmsSender = { sms_sending_profile_id: number } | { from_name: string }

interface SendSmsConfig {
  hookSecret: string
  apiKey: string
  sender: SmsSender
}

function hookError(status: number, message: string): Response {
  return Response.json({ error: { http_code: status, message } }, { status })
}

export function createSendSmsHandler(
  { hookSecret, apiKey, sender }: SendSmsConfig,
  send: typeof fetch = fetch,
): (request: Request) => Promise<Response> {
  const secret = hookSecret.slice(HOOK_SECRET_PREFIX.length)
  if (!hookSecret.startsWith(HOOK_SECRET_PREFIX) || !secret) {
    throw new Error('Invalid Supabase Send SMS Hook secret.')
  }
  const webhook = new Webhook(secret)

  return async (request) => {
    if (request.method !== 'POST') {
      return hookError(405, 'Method not allowed.')
    }

    const rawBody = await request.text().catch(() => null)
    if (rawBody === null) {
      return hookError(400, 'Invalid request body.')
    }
    if (new TextEncoder().encode(rawBody).byteLength > MAX_HOOK_BODY_BYTES) {
      return hookError(413, 'Request body is too large.')
    }

    let event: unknown
    try {
      event = webhook.verify(rawBody, Object.fromEntries(request.headers))
    } catch {
      return hookError(401, 'Invalid SMS hook signature.')
    }

    if (!event || typeof event !== 'object' || !('sms' in event)) {
      return hookError(400, 'Invalid SMS hook payload.')
    }
    const { sms } = event
    if (!sms || typeof sms !== 'object' || !('phone' in sms) || !('otp' in sms)) {
      return hookError(400, 'Invalid SMS hook payload.')
    }

    // Auth supplies the destination separately from the account's current phone.
    // Using the account phone here could send a phone-change code to the old number.
    const phone = typeof sms.phone === 'string' ? sms.phone.replace(/^\+/, '') : ''
    if (!/^9725\d{8}$/.test(phone) || typeof sms.otp !== 'string' || !/^\d{6}$/.test(sms.otp)) {
      return hookError(400, 'Invalid SMS recipient or code.')
    }

    try {
      const response = await send(ACTIVE_TRAIL_SMS_URL, {
        method: 'POST',
        headers: {
          Authorization: apiKey,
          'Content-Type': 'application/json',
        },
        signal: AbortSignal.timeout(ACTIVE_TRAIL_TIMEOUT_MS),
        redirect: 'error',
        body: JSON.stringify({
          details: {
            name: 'Meet-M Login SMS',
            ...sender,
            content: `קוד האימות שלך ל-Meet-M: ${sms.otp}`,
            can_unsubscribe: false,
          },
          scheduling: { send_now: true },
          mobiles: [{ phone_number: phone }],
        }),
      })
      await response.body?.cancel().catch(() => undefined)
      if (response.ok) {
        return Response.json({})
      }
    } catch {
      // A timeout may occur after the provider has accepted the message.
    }

    // Keep provider responses out of Auth errors and omit automatic retries.
    return hookError(502, 'Could not send the SMS verification code.')
  }
}
