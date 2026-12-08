import dayjs from 'dayjs'
import utc from 'dayjs/plugin/utc'
import timezone from 'dayjs/plugin/timezone'
import type { GuestRsvpRecord } from '@/services/guests/guest-rsvp-response'
import type { SubmitGuestRsvpRequest } from '@/services/guests/guest-rsvp-request'
import { MAX_TABLE_GUESTS } from './table-capacity'

dayjs.extend(utc)
dayjs.extend(timezone)
export const MAX_RSVP_COUNT = MAX_TABLE_GUESTS
export const MAX_RSVP_NOTES_LENGTH = 2000
export const MAX_RSVP_ALLERGIES = 10
export const MAX_RSVP_ALLERGY_TEXT_LENGTH = 2000

export function validRsvpNotes(value: unknown): value is string {
  return typeof value === 'string' && value.length <= MAX_RSVP_NOTES_LENGTH
}
export const RSVP_COUNT_FIELDS = [
  'adults',
  'children',
  'veg_adults',
  'veg_children',
  'vegan_adults',
  'vegan_children',
  'glatt_adults',
  'glatt_children',
  'celiac_adults',
  'celiac_children',
  'allergy_adults',
  'allergy_children',
] as const
export type RsvpCountField = (typeof RSVP_COUNT_FIELDS)[number]
export type RsvpCounts = Record<RsvpCountField, number>
export interface RsvpAllergy {
  id: string
  note: string
  adults: number
  children: number
}

export type RsvpValidationIssue =
  | 'invalidCounts'
  | 'attendanceRequired'
  | 'attendanceExceeded'
  | 'preferencesExceeded'
  | 'allergyDescriptionRequired'
  | 'allergyTextTooLong'
  | 'invalidAllergies'
  | 'notesTooLong'

export function isRsvpAllergyList(value: unknown): value is RsvpAllergy[] {
  return (
    Array.isArray(value) &&
    value.length <= MAX_RSVP_ALLERGIES &&
    value.every(
      (row) =>
        row !== null &&
        typeof row === 'object' &&
        typeof row.id === 'string' &&
        row.id.length > 0 &&
        row.id.length <= 100 &&
        typeof row.note === 'string' &&
        [row.adults, row.children].every(
          (count) => Number.isInteger(count) && count >= 0 && count <= MAX_RSVP_COUNT,
        ),
    ) &&
    new Set(value.map((row) => row.id)).size === value.length
  )
}

export function initialRsvpAllergies(
  guest: { allergy_note: string | null; allergy_details?: unknown },
  counts: RsvpCounts,
): RsvpAllergy[] {
  if (isRsvpAllergyList(guest.allergy_details) && guest.allergy_details.length) {
    return guest.allergy_details.map((row, index) => ({ ...row, id: `saved-${index}` }))
  }
  // Old records have only a combined note; preserve it without inventing groups.
  return [
    {
      id: 'initial',
      note: guest.allergy_note ?? '',
      adults: counts.allergy_adults,
      children: counts.allergy_children,
    },
  ]
}

export function rsvpAllergyNote(allergies: RsvpAllergy[]): string {
  return allergies
    .map((row) => row.note.trim())
    .filter(Boolean)
    .join('; ')
}

export function rsvpAllergyCounts(
  allergies: RsvpAllergy[],
): Pick<RsvpCounts, 'allergy_adults' | 'allergy_children'> {
  return {
    allergy_adults: allergies.reduce((sum, row) => sum + row.adults, 0),
    allergy_children: allergies.reduce((sum, row) => sum + row.children, 0),
  }
}

export function rsvpValidationIssue(
  counts: RsvpCounts,
  allergies: RsvpAllergy[],
  notes: string,
): RsvpValidationIssue | null {
  if (
    RSVP_COUNT_FIELDS.some(
      (key) => !Number.isInteger(counts[key]) || counts[key] < 0 || counts[key] > MAX_RSVP_COUNT,
    )
  )
    return 'invalidCounts'
  if (counts.adults + counts.children === 0) return 'attendanceRequired'
  if (counts.adults + counts.children > MAX_TABLE_GUESTS) return 'attendanceExceeded'
  if (!validRsvpCounts(counts)) return 'preferencesExceeded'
  if (!validRsvpNotes(notes)) return 'notesTooLong'
  if (!isRsvpAllergyList(allergies)) return 'invalidAllergies'
  if (allergies.some((row) => row.adults + row.children > 0 && !row.note.trim()))
    return 'allergyDescriptionRequired'
  if (
    allergies.some((row) => row.note.length > MAX_RSVP_ALLERGY_TEXT_LENGTH) ||
    rsvpAllergyNote(allergies).length > MAX_RSVP_ALLERGY_TEXT_LENGTH
  )
    return 'allergyTextTooLong'
  return null
}

export function initialRsvpCounts(
  guest: Pick<GuestRsvpRecord, 'adults' | 'children'> & Partial<Record<RsvpCountField, unknown>>,
): RsvpCounts {
  return Object.fromEntries(
    RSVP_COUNT_FIELDS.map((key) => [
      key,
      typeof guest[key] === 'number' &&
      Number.isInteger(guest[key]) &&
      guest[key] >= 0 &&
      guest[key] <= MAX_RSVP_COUNT
        ? guest[key]
        : key === 'adults'
          ? 1
          : 0,
    ]),
  ) as RsvpCounts
}

/** Both API and UI validate the same limits; rejected responses clear all counts. */
export function validRsvpCounts(counts: RsvpCounts): boolean {
  if (
    RSVP_COUNT_FIELDS.some(
      (key) => !Number.isInteger(counts[key]) || counts[key] < 0 || counts[key] > MAX_RSVP_COUNT,
    )
  )
    return false
  if (counts.adults + counts.children === 0) return false
  if (counts.adults + counts.children > MAX_TABLE_GUESTS) return false
  for (const group of ['adults', 'children'] as const) {
    // The same attendee can have multiple dietary requirements.
    if (
      ['veg', 'vegan', 'glatt', 'celiac', 'allergy'].some(
        (category) => counts[`${category}_${group}` as RsvpCountField] > counts[group],
      )
    )
      return false
  }
  return true
}

export function rsvpSubmission(
  eventId: string,
  guestId: string,
  counts: RsvpCounts,
  allergies: RsvpAllergy[],
  attending: boolean,
  notes?: string,
): SubmitGuestRsvpRequest {
  return {
    eventId,
    guestId,
    status: attending ? 'approved' : 'rejected',
    ...(notes !== undefined ? { notes: notes.trim() } : {}),
    ...Object.fromEntries(RSVP_COUNT_FIELDS.map((key) => [key, attending ? counts[key] : 0])),
    ...(attending ? rsvpAllergyCounts(allergies) : {}),
    allergy_details: attending ? allergies.map((row) => ({ ...row, note: row.note.trim() })) : [],
    allergy_note: attending ? rsvpAllergyNote(allergies) : '',
  }
}

export function publicEventText(
  details: Record<string, unknown>,
  key: string,
  alias?: string,
): string {
  const value = details[key] ?? (alias ? details[alias] : undefined)
  return typeof value === 'string' ? value : ''
}

export function safeRsvpImage(value: string): string {
  return /^https?:\/\//i.test(value) || (value.startsWith('/') && !value.startsWith('//'))
    ? value
    : ''
}

export function rsvpNavigation(details: Record<string, unknown>): {
  maps: string
  waze: string
  calendar: string
} {
  const location = [
    publicEventText(details, 'hallName', 'hall_name'),
    publicEventText(details, 'hallAddress', 'hall_address'),
  ]
    .filter(Boolean)
    .join(', ')
  const date = publicEventText(details, 'date', 'event_date')
  const time = publicEventText(details, 'time', 'event_time') || '19:00'
  let calendar = ''
  // Parse the event's wall-clock time in Israel, independent of the guest's device timezone.
  if (
    /^\d{4}-\d{2}-\d{2}$/.test(date) &&
    dayjs(date).isValid() &&
    /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(time)
  ) {
    const start = dayjs.tz(`${date}T${time}:00`, 'Asia/Jerusalem')
    if (start.isValid() && start.format('YYYY-MM-DD') === date) {
      const query = new URLSearchParams({
        action: 'TEMPLATE',
        text: publicEventText(details, 'title', 'event_name'),
        dates: `${start.utc().format('YYYYMMDDTHHmmss[Z]')}/${start.add(3, 'hour').utc().format('YYYYMMDDTHHmmss[Z]')}`,
        location,
        ctz: 'Asia/Jerusalem',
      })
      calendar = `https://calendar.google.com/calendar/render?${query}`
    }
  }
  return {
    maps: location
      ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(location)}`
      : '',
    waze: location ? `https://www.waze.com/ul?q=${encodeURIComponent(location)}&navigate=yes` : '',
    calendar,
  }
}
