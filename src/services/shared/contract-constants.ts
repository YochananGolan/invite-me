/**
 * Fixed contract values shared across feature adapters. Importing these avoids
 * magic strings and keeps the frontend aligned with the transferred routes and
 * the legacy data model (docs/data-model.md).
 */

/**
 * RSVP status buckets. Guests may only SUBMIT `approved` or `rejected` (the
 * `POST /api/guest-rsvp` route rejects anything else); `pending` is a read-only
 * value seen in stored data for guests who have not yet responded.
 */
export const RsvpStatus = {
  Approved: 'approved',
  Rejected: 'rejected',
  Pending: 'pending',
} as const
export type RsvpStatus = (typeof RsvpStatus)[keyof typeof RsvpStatus]

/** Statuses a guest is allowed to submit via the public RSVP endpoint. */
export type RsvpSubmitStatus = typeof RsvpStatus.Approved | typeof RsvpStatus.Rejected

/** Channel an invitation was delivered through (`invited_guests.invitation_channel`). */
export const InvitationChannel = {
  Sms: 'sms',
  WhatsApp: 'whatsapp',
} as const
export type InvitationChannel = (typeof InvitationChannel)[keyof typeof InvitationChannel]

/** Event lifecycle status (`events.status`, docs/data-model.md §1). */
export const EventStatus = {
  Active: 'active',
  Draft: 'draft',
  Archived: 'archived',
} as const
export type EventStatus = (typeof EventStatus)[keyof typeof EventStatus]
