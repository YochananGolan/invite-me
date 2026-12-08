import dayjs from 'dayjs'
import customParseFormat from 'dayjs/plugin/customParseFormat'
import utc from 'dayjs/plugin/utc'
import timezone from 'dayjs/plugin/timezone'

import type { EventRow } from '@/services/events/event-row'
import { EventStatus } from '@/services/shared/contract-constants'

dayjs.extend(customParseFormat)
dayjs.extend(utc)
dayjs.extend(timezone)
export const EVENT_TIMEZONE = 'Asia/Jerusalem'

export function isEventRecordActive(
  event: Pick<EventRow, 'event_details' | 'status'>,
  now = dayjs(),
): boolean {
  const date = eventDate(event)
  return (
    event.status !== EventStatus.Archived &&
    date !== null &&
    date >= now.tz(EVENT_TIMEZONE).format('YYYY-MM-DD')
  )
}

export function eventDate(event: Pick<EventRow, 'event_details'>): string | null {
  const details = event.event_details ?? {}
  const raw = details.date ?? details.event_date ?? details.start_datetime ?? details.end_datetime
  if (typeof raw !== 'string') return null
  const date = raw.split(/[T ]/)[0]
  const parsed = dayjs(
    date,
    ['YYYY-MM-DD', 'D.M.YYYY', 'DD.MM.YYYY', 'D/M/YYYY', 'DD/MM/YYYY', 'D-M-YYYY'],
    true,
  )
  return parsed.isValid() ? parsed.format('YYYY-MM-DD') : null
}

export function isCreationDraft(event: EventRow): boolean {
  // Legacy treats a dated, non-archived event as managed, regardless of wizard progress.
  if (eventDate(event)) return false
  const details = event.event_details ?? {}
  const step = details.progress_step
  return (
    details.wizard_draft === true ||
    event.event_type === 'טיוטה' ||
    (typeof step === 'number' && step < 5 && event.status !== EventStatus.Active)
  )
}

/** Legacy lifecycle depends on event date, never on payment or message delivery. */
export function planEventLifecycle(
  events: EventRow[],
  now = dayjs(),
): {
  current: EventRow | null
  archiveIds: string[]
  demoteIds: string[]
} {
  const today = now.tz(EVENT_TIMEZONE).format('YYYY-MM-DD')
  const managed = events.filter((event) => event.status !== EventStatus.Archived)
  const archiveIds = managed
    .filter((event) => {
      const date = eventDate(event)
      return date !== null && date < today
    })
    .map((event) => event.id)
  // The repository orders newest first, matching legacy _app's primary selection.
  const eligible = managed.filter((event) => isEventRecordActive(event, now))
  const current = eligible[0] ?? null
  const demoteIds = managed
    .filter(
      (event) =>
        current !== null &&
        event.id !== current?.id &&
        event.status === EventStatus.Active &&
        !archiveIds.includes(event.id),
    )
    .map((event) => event.id)
  return { current, archiveIds, demoteIds }
}

export function getEventCountdown(event: EventRow, now = dayjs()): [number, number, number] {
  const date = eventDate(event)
  if (!date) return [0, 0, 0]
  const rawTime = event.event_details?.time ?? event.event_details?.event_time
  const time = typeof rawTime === 'string' && /^\d{2}:\d{2}$/.test(rawTime) ? rawTime : '00:00'
  const target = dayjs.tz(`${date} ${time}`, EVENT_TIMEZONE)
  const minutes = Math.max(0, target.diff(now, 'minute'))
  return [Math.floor(minutes / 1440), Math.floor(minutes / 60) % 24, minutes % 60]
}
