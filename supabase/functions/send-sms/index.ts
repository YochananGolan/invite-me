import { createSendSmsHandler, type SmsSender } from './handler.ts'

const hookSecret = Deno.env.get('SEND_SMS_HOOK_SECRET')?.trim()
const apiKey = Deno.env.get('ACTIVETRAIL_OTP_API_KEY')?.trim()
const profile = Deno.env.get('ACTIVETRAIL_OTP_SENDER_PROFILE_ID')?.trim()
const name = Deno.env.get('ACTIVETRAIL_OTP_FROM_NAME')?.trim()

if (!hookSecret || !apiKey) {
  throw new Error('Missing SMS hook configuration.')
}

let sender: SmsSender
if (profile && !name && /^\d+$/.test(profile)) {
  const profileId = Number(profile)
  if (!Number.isSafeInteger(profileId) || profileId < 1) {
    throw new Error('Invalid ActiveTrail SMS sender profile.')
  }
  sender = { sms_sending_profile_id: profileId }
} else if (name && !profile && /^[A-Za-z]{1,11}$/.test(name)) {
  sender = { from_name: name }
} else {
  throw new Error('Configure exactly one ActiveTrail SMS sender.')
}

Deno.serve(createSendSmsHandler({ hookSecret, apiKey, sender }))
