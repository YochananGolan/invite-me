import type { RsvpSubmitStatus } from '@/services/shared/contract-constants'
import type { RsvpAllergy } from '@/domain/guest-rsvp'

/** Query params for `GET /api/guest-rsvp`. Public endpoint — no bearer. */
export interface GetGuestRsvpRequest {
  readonly eventId: string
  readonly guestId: string
}

/**
 * Body for `POST /api/guest-rsvp` (public). Mirrors the fields the route reads
 * and writes onto `invited_guests`. Headcount fields default to 0 server-side
 * when omitted; `status` must be `approved` or `rejected`.
 */
export interface SubmitGuestRsvpRequest {
  readonly eventId: string
  readonly guestId: string
  readonly status: RsvpSubmitStatus
  readonly adults?: number
  readonly children?: number
  readonly veg_adults?: number
  readonly veg_children?: number
  readonly vegan_adults?: number
  readonly vegan_children?: number
  readonly glatt_adults?: number
  readonly glatt_children?: number
  readonly celiac_adults?: number
  readonly celiac_children?: number
  readonly allergy_adults?: number
  readonly allergy_children?: number
  readonly allergy_note?: string
  readonly allergy_details?: RsvpAllergy[]
  readonly notes?: string
}
