import { readEventDraft } from '@/services/event-draft/event-draft-session'
import {
  readInvitationDocument,
  saveInvitationDocument,
} from '@/services/invitation-document/invitation-document-session'
import { eventRepository } from './event-repository'
import type { EventRow } from './event-row'
import type { ApiResult } from '@/services/shared/repository-result'
import { ApiErrorKind } from '@/services/shared/repository-result'
import { EventStatus } from '@/services/shared/contract-constants'
import { isEventRecordActive } from '@/domain/dashboard'
import { ACTIVE_EVENT_EXISTS, getCurrentEvent } from './active-event-service'
import {
  persistInvitationMedia,
  persistInvitationPreview,
} from '@/services/invitation-document/invitation-media-service'

const EVENT_ID_KEY = 'meet-m:created-event-id'
const pendingSaves = new Map<string, Promise<ApiResult<EventRow>>>()

export function readCreatedEventId(): string | null {
  try {
    return window.sessionStorage.getItem(EVENT_ID_KEY)
  } catch {
    return null
  }
}

export function getSavedEvent(id: string): Promise<ApiResult<EventRow | null>> {
  return eventRepository.getEvent(id)
}

/** Load the owner's unfinished server checkpoints, independent of browser storage. */
export async function listSavedGuestEvents(): Promise<ApiResult<EventRow[]>> {
  const result = await eventRepository.listMyEvents()
  if (!result.ok) return result
  return {
    ok: true,
    data: result.data.filter(
      (event) =>
        event.status !== EventStatus.Archived &&
        (event.event_details?.progress_step === 3 || event.event_details?.progress_step === 4),
    ),
  }
}

export function getDraftResumePath(event: EventRow): string {
  const route = event.event_details?.progress_step === 4 ? '/create/packages' : '/create/guests'
  return `${route}?eventId=${encodeURIComponent(event.id)}`
}

/** Persist the next checkpoint before navigating; never activate an event here. */
export async function advanceToPackages(eventId: string): Promise<ApiResult<EventRow>> {
  const existing = await eventRepository.getEvent(eventId)
  if (!existing.ok) return existing
  if (
    !existing.data ||
    existing.data.status === EventStatus.Archived ||
    ![3, 4].includes(Number(existing.data.event_details?.progress_step))
  ) {
    return { ok: false, error: { kind: ApiErrorKind.Contract, message: 'No resumable draft.' } }
  }
  return eventRepository.updateEvent(eventId, {
    event_details: { ...(existing.data.event_details ?? {}), progress_step: 4 },
  })
}

export function clearCreatedEventId(): void {
  try {
    window.sessionStorage.removeItem(EVENT_ID_KEY)
  } catch {
    // Storage can be unavailable in private browsing.
  }
}

/** Persist the editor checkpoint using the existing jsonb event_details contract. */
async function performSave(userId: string): Promise<ApiResult<EventRow>> {
  const existingId = readCreatedEventId()
  const active = await getCurrentEvent()
  if (!active.ok) return active
  if (active.data && active.data.id !== existingId)
    return {
      ok: false,
      error: {
        kind: ApiErrorKind.Contract,
        code: ACTIVE_EVENT_EXISTS,
        message: 'An active event already exists.',
      },
    }
  const draft = readEventDraft()
  const document = readInvitationDocument(draft?.templateId)
  if (!draft || !document) {
    return {
      ok: false,
      error: { kind: ApiErrorKind.Contract, message: 'The invitation draft is incomplete.' },
    }
  }

  let savedDocument = document
  let invitationPath: string | null
  try {
    if (document.assets.length) savedDocument = await persistInvitationMedia(document, userId)
    invitationPath = await persistInvitationPreview(document, userId)
  } catch {
    return {
      ok: false,
      error: {
        kind: ApiErrorKind.Contract,
        message: 'Could not save invitation images. Check the private Storage bucket and policies.',
      },
    }
  }
  const details: Record<string, unknown> = {
    ...draft.details,
    templateId: draft.templateId,
    template_src: document.page.background.value,
    invitation_document: savedDocument,
    progress_step: 3,
  }
  // Preserve any existing legacy count without introducing one for new events.
  delete details.tableCount
  const nextStatus = isEventRecordActive({ event_details: details, status: EventStatus.Draft })
    ? EventStatus.Active
    : EventStatus.Draft
  if (existingId) {
    const existing = await eventRepository.getEvent(existingId)
    if (!existing.ok) return existing
    if (existing.data) {
      if (
        existing.data.user_id !== userId ||
        existing.data.status === EventStatus.Archived ||
        ![3, 4].includes(Number(existing.data.event_details?.progress_step))
      ) {
        return {
          ok: false,
          error: { kind: ApiErrorKind.Contract, message: 'No editable owned draft.' },
        }
      }
      const saved = await eventRepository.updateEvent(existingId, {
        ...(invitationPath ? { invitation_path: invitationPath } : {}),
        event_type: draft.eventType,
        status: nextStatus,
        event_details: { ...(existing.data.event_details ?? {}), ...details },
      })
      if (saved.ok) saveInvitationDocument(savedDocument)
      return saved
    }
    clearCreatedEventId()
    return {
      ok: false,
      error: { kind: ApiErrorKind.Contract, message: 'The saved draft is unavailable.' },
    }
  }

  const created = await eventRepository.createEvent({
    ...(invitationPath ? { invitation_path: invitationPath } : {}),
    user_id: userId,
    event_type: draft.eventType,
    event_details: details,
    status: nextStatus,
  })
  if (created.ok) {
    saveInvitationDocument(savedDocument)
    try {
      window.sessionStorage.setItem(EVENT_ID_KEY, created.data.id)
    } catch {
      // The returned id still allows navigation in this render.
    }
  }
  return created
}

/** Keep React effect replays from creating two events for one editor checkpoint. */
export function saveCurrentEvent(userId: string): Promise<ApiResult<EventRow>> {
  const pendingSave = pendingSaves.get(userId)
  if (pendingSave) return pendingSave
  const save = performSave(userId)
  pendingSaves.set(userId, save)
  const clearPending = (): void => {
    if (pendingSaves.get(userId) === save) pendingSaves.delete(userId)
  }
  void save.then(clearPending, clearPending)
  return save
}
