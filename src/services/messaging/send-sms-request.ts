/**
 * Request for `POST /api/send-sms`.
 *
 * SECURITY (api-map discrepancy #1): the transferred route requires a bearer
 * token and, when `eventId` is given, event ownership BEFORE any send — unlike
 * the legacy "send immediately" behavior. This is therefore a bearer mutation
 * to the same-origin backend. The frontend NEVER calls ActiveTrail directly.
 */
export interface SmsGuest {
  readonly id?: string
  readonly phone: string
  readonly first_name?: string
  readonly last_name?: string
  readonly [key: string]: unknown
}

export interface SendSmsRequest {
  readonly guests: ReadonlyArray<SmsGuest>
  readonly message: string
  readonly eventId?: string
}
