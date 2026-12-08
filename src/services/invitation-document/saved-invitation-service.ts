import { loadGuestList } from '@/services/guests/guest-list-service'
import { eventRepository } from '@/services/events/event-repository'
import { eventDetailsDraft } from '@/services/events/event-details-service'
import type { EventRow } from '@/services/events/event-row'
import { ApiErrorKind, type ApiResult } from '@/services/shared/repository-result'
import { saveEventDraft } from '@/services/event-draft/event-draft-session'
import {
  parseInvitationDocument,
  readInvitationDocument,
  saveInvitationDocument,
  type InvitationDocument,
} from './invitation-document-session'
import {
  persistInvitationMedia,
  persistInvitationPreview,
  restoreMediaLibrary,
} from './invitation-media-service'
import { mediaRepository } from './media-repository'

export interface SavedInvitation {
  event: EventRow | null
  document: InvitationDocument | null
  previewUrl: string | null
}

/** Server event and invitation_path are authoritative; local editor checkpoints are not previews. */
export async function loadSavedInvitation(
  userId: string,
  eventId?: string,
): Promise<ApiResult<SavedInvitation>> {
  const result = await loadGuestList(userId, eventId)
  if (!result.ok) return result
  const event = result.data.event
  if (event && event.user_id !== userId)
    return { ok: false, error: { kind: ApiErrorKind.Auth, message: 'Invitation unavailable.' } }
  try {
    return {
      ok: true,
      data: {
        event,
        document: parseInvitationDocument(event?.event_details?.invitation_document),
        previewUrl: event?.invitation_path
          ? mediaRepository.previewUrl(event.invitation_path)
          : null,
      },
    }
  } catch {
    return {
      ok: false,
      error: { kind: ApiErrorKind.Contract, message: 'Invitation preview unavailable.' },
    }
  }
}

/** Hydrate the existing editor only after the owner explicitly chooses Edit. */
export function prepareSavedInvitation(invitation: SavedInvitation): boolean {
  if (
    !invitation.event ||
    !invitation.document ||
    invitation.document.templateId.startsWith('custom:') ||
    String(invitation.event.event_details?.templateId ?? '').startsWith('custom:')
  )
    return false
  const draft = eventDetailsDraft(invitation.event)
  if (!draft) return false
  if (!saveInvitationDocument(invitation.document)) return false
  saveEventDraft({ ...draft, templateId: invitation.document.templateId })
  restoreMediaLibrary(invitation.document.assets)
  return true
}

/** Updates one existing event; never enters the creation/payment/message flow. */
export async function saveExistingInvitation(
  userId: string,
  eventId: string,
): Promise<ApiResult<EventRow>> {
  const document = readInvitationDocument()
  if (!document)
    return { ok: false, error: { kind: ApiErrorKind.Contract, message: 'No editable invitation.' } }
  const result = await eventRepository.getEvent(eventId)
  if (!result.ok) return result
  if (!result.data || result.data.user_id !== userId)
    return { ok: false, error: { kind: ApiErrorKind.Auth, message: 'Invitation unavailable.' } }
  if (
    document.templateId.startsWith('custom:') ||
    String(result.data.event_details?.templateId ?? '').startsWith('custom:')
  )
    return {
      ok: false,
      error: { kind: ApiErrorKind.Contract, message: 'Uploaded invitations are not editable.' },
    }
  try {
    const savedDocument = await persistInvitationMedia(document, userId)
    const invitationPath = await persistInvitationPreview(document, userId)
    if (!invitationPath)
      return {
        ok: false,
        error: { kind: ApiErrorKind.Contract, message: 'Invitation preview missing.' },
      }
    const saved = await eventRepository.updateEvent(eventId, {
      invitation_path: invitationPath,
      event_details: {
        ...result.data.event_details,
        templateId: savedDocument.templateId,
        template_src: savedDocument.page.background.value,
        invitation_document: savedDocument,
      },
    })
    if (saved.ok) saveInvitationDocument(savedDocument)
    return saved
  } catch {
    return { ok: false, error: { kind: ApiErrorKind.Unknown, message: 'Invitation save failed.' } }
  }
}
