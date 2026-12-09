/**
 * Request for `POST /api/whatsapp/send-event-invite` (bearer + event ownership
 * mutation). `guestId` targets one guest; `guestIds` targets a subset; neither
 * sends to the whole event. The frontend NEVER calls GreenAPI/Meta directly.
 */
export interface SendWhatsAppInviteRequest {
  readonly eventId: string
  readonly guestId?: string
  readonly guestIds?: ReadonlyArray<string>
}
