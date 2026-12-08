import { apiGet, apiPost } from '@/lib/api'
import type { ApiResult } from '@/lib/api'
import type { RsvpStatus } from '@/services/shared/contract-constants'
import type { GetGuestRsvpRequest, SubmitGuestRsvpRequest } from './guest-rsvp-request'
import type {
  GetGuestRsvpResponse,
  GuestRsvpRecord,
  InvitationPreview,
  SubmitGuestRsvpResponse,
} from './guest-rsvp-response'

/**
 * Thin typed adapter over the PUBLIC guest RSVP endpoints. No bearer is
 * required (and the client would not attach one cross-origin anyway). No
 * business logic or Supabase here.
 */

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function parseGetRsvp(raw: unknown): GetGuestRsvpResponse {
  if (!isRecord(raw) || !isRecord(raw.guest) || typeof raw.guest.id !== 'string') {
    throw new Error('Expected { guest: { id } }.')
  }
  const eventDetails = isRecord(raw.eventDetails) ? raw.eventDetails : {}
  const invitationUrl = typeof raw.invitationUrl === 'string' ? raw.invitationUrl : ''
  const previewValue = raw.invitationPreview
  const preview =
    isRecord(previewValue) &&
    typeof previewValue.url === 'string' &&
    typeof previewValue.width === 'number' &&
    previewValue.width > 0 &&
    typeof previewValue.height === 'number' &&
    previewValue.height > 0 &&
    typeof previewValue.mimeType === 'string'
      ? (previewValue as unknown as InvitationPreview)
      : undefined
  return {
    // The route selects `*`; the record is passed through with its typed
    // surface. Casting is confined to this guard, not leaked to callers.
    guest: raw.guest as unknown as GuestRsvpRecord,
    eventDetails,
    invitationUrl,
    invitationPreview: preview,
  }
}

function parseSubmitRsvp(raw: unknown): SubmitGuestRsvpResponse {
  if (
    !isRecord(raw) ||
    raw.success !== true ||
    !isRecord(raw.data) ||
    typeof raw.data.id !== 'string' ||
    (raw.data.status !== 'approved' && raw.data.status !== 'rejected')
  ) {
    throw new Error('Expected { success: true, data: { id, status } }.')
  }
  return {
    success: true,
    data: { id: raw.data.id, status: raw.data.status as RsvpStatus },
  }
}

export const guestService = {
  getRsvp(request: GetGuestRsvpRequest): Promise<ApiResult<GetGuestRsvpResponse>> {
    return apiGet<GetGuestRsvpResponse>('/api/guest-rsvp', {
      query: { eventId: request.eventId, guestId: request.guestId },
      parse: parseGetRsvp,
    })
  },

  submitRsvp(request: SubmitGuestRsvpRequest): Promise<ApiResult<SubmitGuestRsvpResponse>> {
    // A mutation with no idempotency key: the client forces retries to 0, so a
    // timeout does not silently re-submit the RSVP.
    return apiPost<SubmitGuestRsvpResponse>('/api/guest-rsvp', request, { parse: parseSubmitRsvp })
  },
}
