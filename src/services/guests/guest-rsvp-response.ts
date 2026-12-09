import type { RsvpStatus } from '@/services/shared/contract-constants'

/**
 * Guest record as returned by `GET /api/guest-rsvp` (from
 * `fetchGuestRsvpData`, which selects `*` from `invited_guests`). Only the
 * fields the frontend reliably reads are typed; the index signature preserves
 * any additional columns the row carries without forcing a shape change here.
 */
export interface GuestRsvpRecord {
  readonly id: string
  readonly event_id: string
  readonly first_name: string | null
  readonly last_name: string | null
  readonly phone: string | null
  readonly status: RsvpStatus | null
  readonly adults: number | null
  readonly children: number | null
  readonly allergy_note: string | null
  readonly allergy_details?: unknown
  readonly notes?: string | null
  readonly [key: string]: unknown
}

/**
 * Compatibility block for the nullable
 * `invitationPreview` so the guest page can show a ready image without loading
 * the editor engine. The transferred route does NOT emit this yet — it is typed
 * here as optional so adapters can read it once the backend adds it. No
 * persistence is implemented in M1-04.
 */
export interface InvitationPreview {
  readonly url: string
  readonly width: number
  readonly height: number
  readonly mimeType: string
}

/** Response for `GET /api/guest-rsvp`. */
export interface GetGuestRsvpResponse {
  readonly guest: GuestRsvpRecord
  /** parsed `events.event_details` JSON (shape is intentionally loose). */
  readonly eventDetails: Record<string, unknown>
  /** resolved invitation image URL (storage/public/template fallback). */
  readonly invitationUrl: string
  /** M2/M3 compatible addition — not yet emitted by the route. */
  readonly invitationPreview?: InvitationPreview
}

/** Response for `POST /api/guest-rsvp`. */
export interface SubmitGuestRsvpResponse {
  readonly success: true
  readonly data: {
    readonly id: string
    readonly status: RsvpStatus
  }
}
