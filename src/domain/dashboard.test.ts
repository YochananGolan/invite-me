import dayjs from 'dayjs'
import { describe, expect, it } from 'vitest'
import { eventDate, getEventCountdown, planEventLifecycle } from './dashboard'
import { makeEvent } from '@/test/fixtures/dashboard'

describe('dashboard lifecycle', () => {
  const now = dayjs('2026-10-26T12:00:00Z')
  it('keeps one current event, demotes the others and archives ended events', () => {
    const result = planEventLifecycle(
      [
        makeEvent('new', '2026-11-01'),
        makeEvent('other', '2026-12-01'),
        makeEvent('past', '2026-10-25'),
      ],
      now,
    )
    expect(result.current?.id).toBe('new')
    expect(result.demoteIds).toEqual(['other'])
    expect(result.archiveIds).toEqual(['past'])
  })
  it('uses the legacy date rule even before payment and wizard completion', () => {
    const event = makeEvent('draft', '2026-11-01', {
      status: 'draft',
      event_details: { date: '2026-11-01', progress_step: 3 },
    })
    expect(planEventLifecycle([event], now)).toEqual({
      current: event,
      archiveIds: [],
      demoteIds: [],
    })
  })
  it('retains a same-day event until midnight in Israel, independent of browser timezone', () => {
    const event = makeEvent('today', '2026-10-26')
    expect(planEventLifecycle([event], dayjs('2026-10-26T21:30:00Z')).current?.id).toBe('today')
    expect(planEventLifecycle([event], dayjs('2026-10-26T22:30:00Z')).archiveIds).toEqual(['today'])
  })
  it('accepts legacy dates and rejects impossible dates', () => {
    expect(eventDate(makeEvent('legacy', '1.11.2026'))).toBe('2026-11-01')
    expect(eventDate(makeEvent('invalid', '2026-02-31'))).toBeNull()
  })
  it('counts down to the event time in Israel and never shows negatives', () => {
    const event = makeEvent('event', '2026-10-27')
    expect(getEventCountdown(event, dayjs('2026-10-26T16:00:00Z'))).toEqual([1, 0, 30])
    expect(getEventCountdown(event, dayjs('2026-10-28T00:00:00Z'))).toEqual([0, 0, 0])
  })
})
