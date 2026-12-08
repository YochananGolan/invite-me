import { EMPTY_EVENT_DETAILS, type EventDraft } from '@/domain/event-draft'
import { eventDate } from '@/domain/dashboard'
import { isEventType } from '@/domain/event-types'
import { getEventDetailsErrors } from '@/domain/event-details-validation'
import { eventRepository } from './event-repository'
import type { EventRow } from './event-row'
import { ApiErrorKind, type ApiResult } from '@/services/shared/repository-result'

/** Keep the form model separate from legacy jsonb and invitation metadata. */
export function eventDetailsDraft(event: EventRow): EventDraft | null {
  if (!isEventType(event.event_type)) return null
  const raw = event.event_details ?? {}
  const details = { ...EMPTY_EVENT_DETAILS }
  for (const key of Object.keys(details) as (keyof typeof details)[]) {
    const value = raw[key]
    if (typeof value === 'string' || typeof value === 'number') details[key] = String(value)
  }
  const aliases = {
    time: 'event_time',
    hallName: 'hall_name',
    hallAddress: 'hall_address',
    tableCount: 'table_count',
  } as const
  for (const [key, alias] of Object.entries(aliases)) {
    const value = raw[alias]
    if (
      !details[key as keyof typeof aliases] &&
      (typeof value === 'string' || typeof value === 'number')
    )
      details[key as keyof typeof aliases] = String(value)
  }
  details.date = eventDate(event) ?? ''
  return { eventType: event.event_type, templateId: String(raw.templateId ?? ''), details }
}

export async function saveEventDetails(
  userId: string,
  eventId: string,
  draft: EventDraft,
): Promise<ApiResult<EventRow>> {
  if (Object.keys(getEventDetailsErrors(draft)).length)
    return { ok: false, error: { kind: ApiErrorKind.Contract, message: 'Invalid event details.' } }
  const result = await eventRepository.getEvent(eventId)
  if (!result.ok) return result
  if (!result.data || result.data.user_id !== userId)
    return { ok: false, error: { kind: ApiErrorKind.Auth, message: 'Event unavailable.' } }
  const editableDetails = Object.fromEntries(
    Object.entries(draft.details).filter(([key]) => key !== 'tableCount'),
  )
  return eventRepository.updateEvent(eventId, {
    event_details: { ...result.data.event_details, ...editableDetails },
  })
}
