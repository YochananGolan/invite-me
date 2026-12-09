import type { EventDetails, EventDraft } from './event-draft'
import type { EventType } from './event-types'

/** Principal names vary by event type; legacy table counts are preserved but not edited. */
const REQUIRED_FIELDS: Record<EventType, readonly (keyof EventDetails)[]> = {
  חתונה: ['brideName', 'groomName'],
  חינה: ['brideName', 'groomName'],
  'מסיבת אירוסין': ['brideName', 'groomName'],
  'בר מצווה': ['boyName'],
  'בת מצווה': ['girlName'],
  ברית: ['babyParents'],
  בריתה: ['babyParents'],
  'יום הולדת': ['birthdayName'],
  'אירוע עסקי': ['businessName'],
  'הפרשת חלה': ['hostName'],
}

export function getMissingEventDetailsFields(draft: EventDraft): (keyof EventDetails)[] {
  return REQUIRED_FIELDS[draft.eventType].filter((field) => !draft.details[field].trim())
}

export const EVENT_DETAILS_MAX_LENGTH = 255
export type EventDetailsErrors = Partial<
  Record<keyof EventDetails, 'required' | 'tooLong' | 'positiveInteger'>
>

export function getEventDetailsErrors(draft: EventDraft): EventDetailsErrors {
  const errors: EventDetailsErrors = {}
  for (const field of getMissingEventDetailsFields(draft)) errors[field] = 'required'
  for (const field of Object.keys(draft.details) as (keyof EventDetails)[]) {
    if (field === 'tableCount') continue
    if (draft.details[field].length > EVENT_DETAILS_MAX_LENGTH) errors[field] = 'tooLong'
  }
  return errors
}
