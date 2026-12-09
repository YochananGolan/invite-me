import type { EventType } from './event-types'

/** Client-side data gathered before an event is explicitly persisted. */
export interface EventDetails {
  brideName: string
  brideParents: string
  groomName: string
  groomParents: string
  boyName: string
  boyParents: string
  girlName: string
  girlParents: string
  babyParents: string
  birthdayName: string
  birthdayAge: string
  businessName: string
  businessContact: string
  hostName: string
  date: string
  time: string
  chuppahTime: string
  hallName: string
  tableCount: string
  hallAddress: string
}

export interface EventDraft {
  eventType: EventType
  templateId: string
  details: EventDetails
}

export const EMPTY_EVENT_DETAILS: EventDetails = {
  brideName: '',
  brideParents: '',
  groomName: '',
  groomParents: '',
  boyName: '',
  boyParents: '',
  girlName: '',
  girlParents: '',
  babyParents: '',
  birthdayName: '',
  birthdayAge: '',
  businessName: '',
  businessContact: '',
  hostName: '',
  date: '',
  time: '',
  chuppahTime: '',
  hallName: '',
  tableCount: '',
  hallAddress: '',
}

export function createEventDraft(eventType: EventType, templateId: string): EventDraft {
  return {
    eventType,
    templateId,
    details: { ...EMPTY_EVENT_DETAILS },
  }
}
