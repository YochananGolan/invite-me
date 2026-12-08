import type { InvitationDocumentV1 } from './event-response'

/**
 * DOCUMENTED FUTURE contract (M2/M3) — NOT implemented in M1-04.
 *
 * Successful response for `PUT /api/events/{eventId}/invitation`. The machine-distinguishable error
 * codes for this route (400 invalid_document, 401 unauthenticated,
 * 403 event_access_denied, 404 event_not_found, 409 stale_document,
 * 413 document_or_asset_too_large, 422 unsupported_schema_version,
 * 500 save_failed) are documented in docs/api-contracts.md.
 */
export interface SaveInvitationResponse {
  readonly eventId: string
  readonly document: InvitationDocumentV1
  readonly preview: {
    readonly path: string
    readonly url: string
  }
  readonly updatedAt: string
}
