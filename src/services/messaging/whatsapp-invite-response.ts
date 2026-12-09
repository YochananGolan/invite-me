/**
 * Response envelope for `POST /api/whatsapp/send-event-invite` (produced by
 * `sendEventWhatsAppInvites`). Kept intentionally permissive — the per-recipient
 * `results`/`failed` entries are provider-shaped. The frontend reads the
 * summary counters (`queued`/`sent`) and the per-recipient outcome list.
 */
export interface SendWhatsAppInviteResponse {
  readonly queued: number
  readonly sent: number
  readonly failed: ReadonlyArray<unknown>
  readonly results?: ReadonlyArray<unknown>
  readonly total?: number
  readonly skipped?: number
  readonly updatedMessagesSentCount?: number
  readonly message?: string
}
