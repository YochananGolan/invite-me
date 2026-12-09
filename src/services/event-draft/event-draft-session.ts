import { EMPTY_EVENT_DETAILS, type EventDraft } from '@/domain/event-draft'
import { isEventType } from '@/domain/event-types'

const EVENT_DRAFT_SESSION_KEY = 'meet-m:event-draft'

function getSessionStorage(): Storage | null {
  if (typeof window === 'undefined') return null
  try {
    return window.sessionStorage
  } catch {
    return null
  }
}

function isEventDraft(value: unknown): value is EventDraft {
  if (!value || typeof value !== 'object') return false
  const candidate = value as Partial<EventDraft>
  if (!isEventType(candidate.eventType) || typeof candidate.templateId !== 'string') return false
  if (!candidate.details || typeof candidate.details !== 'object') return false

  return Object.keys(EMPTY_EVENT_DETAILS).every(
    (key) => typeof candidate.details?.[key as keyof typeof EMPTY_EVENT_DETAILS] === 'string',
  )
}

/** Returns the explicit draft checkpoint for this browser tab. */
export function readEventDraft(): EventDraft | null {
  const storage = getSessionStorage()
  if (!storage) return null
  try {
    const rawDraft = storage.getItem(EVENT_DRAFT_SESSION_KEY)
    if (!rawDraft) return null
    const parsedDraft: unknown = JSON.parse(rawDraft)
    return isEventDraft(parsedDraft) ? parsedDraft : null
  } catch {
    return null
  }
}

/** Persists an intentional checkpoint; no network request is made. */
export function saveEventDraft(draft: EventDraft): void {
  const storage = getSessionStorage()
  if (!storage) return
  try {
    storage.setItem(EVENT_DRAFT_SESSION_KEY, JSON.stringify(draft))
  } catch {
    /* storage unavailable */
  }
}

/** Discards the event details checkpoint for this browser tab. */
export function clearEventDraft(): void {
  try {
    getSessionStorage()?.removeItem(EVENT_DRAFT_SESSION_KEY)
  } catch {
    /* storage unavailable */
  }
}
