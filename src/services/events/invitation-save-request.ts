import type { InvitationDocumentV1 } from './event-response'

/**
 * DOCUMENTED FUTURE contract (M2/M3) — NOT implemented in M1-04.
 *
 * Request for the explicit invitation Save operation:
 *
 *   PUT /api/events/{eventId}/invitation
 *
 * `expectedUpdatedAt` is the stale-write guard (backend returns 409 on
 * mismatch). The route does not exist yet; no adapter method calls it in this
 * milestone. This type exists so M2/M3 implements the agreed shape.
 */
export interface SaveInvitationRequest {
  readonly document: InvitationDocumentV1
  readonly expectedUpdatedAt: string
}
