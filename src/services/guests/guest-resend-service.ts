import { apiPost } from '@/lib/api'
import type { ApiResult } from '@/lib/api'

export interface GuestResendResult {
  state: 'processing' | 'complete'
  sent: number
  failed: number
  unknown: number
  sentIds: string[]
  failedIds: string[]
  unknownIds: string[]
  remaining: number
}
export function resendEventGuests(
  eventId: string,
  guestIds: string[],
  operationId: string,
  fallbackChannel: 'sms' | 'whatsapp' = 'whatsapp',
): Promise<ApiResult<GuestResendResult>> {
  return apiPost(
    '/api/guests/resend',
    { eventId, guestIds, operationId, fallbackChannel },
    {
      retry: 0,
      timeoutMs: 240_000,
      parse(raw: unknown): GuestResendResult {
        if (!raw || typeof raw !== 'object') throw new Error('INVALID_RESEND_RESULT')
        const r = raw as Record<string, unknown>
        if (r.state !== 'complete' && r.state !== 'processing')
          throw new Error('INVALID_RESEND_RESULT')
        if (typeof r.remaining !== 'number' || !Number.isInteger(r.remaining) || r.remaining < 0)
          throw new Error('INVALID_RESEND_RESULT')
        if (r.state === 'processing')
          return {
            state: 'processing',
            sent: 0,
            failed: 0,
            unknown: guestIds.length,
            sentIds: [],
            failedIds: [],
            unknownIds: guestIds,
            remaining: r.remaining,
          }
        for (const field of ['sent', 'failed', 'unknown'])
          if (typeof r[field] !== 'number' || !Number.isInteger(r[field]) || Number(r[field]) < 0)
            throw new Error('INVALID_RESEND_RESULT')
        for (const field of ['sentIds', 'failedIds', 'unknownIds'])
          if (
            !Array.isArray(r[field]) ||
            !(r[field] as unknown[]).every((id) => typeof id === 'string' && guestIds.includes(id))
          )
            throw new Error('INVALID_RESEND_RESULT')
        const allIds = [
          ...(r.sentIds as string[]),
          ...(r.failedIds as string[]),
          ...(r.unknownIds as string[]),
        ]
        if (
          allIds.length !== guestIds.length ||
          new Set(allIds).size !== guestIds.length ||
          (r.sentIds as string[]).length !== r.sent ||
          (r.failedIds as string[]).length !== r.failed ||
          (r.unknownIds as string[]).length !== r.unknown
        )
          throw new Error('INVALID_RESEND_RESULT')
        return r as unknown as GuestResendResult
      },
    },
  )
}
