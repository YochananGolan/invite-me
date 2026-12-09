import dayjs from 'dayjs'
import { describe, expect, it } from 'vitest'

import {
  getAvailableTimeOptions,
  isTimeOptionAvailable,
  TIME_OPTIONS,
  TIME_OPTION_INTERVAL_MINUTES,
} from './time-options'

describe('event time options', () => {
  it('covers a full day in 15-minute intervals', () => {
    expect(TIME_OPTION_INTERVAL_MINUTES).toBe(15)
    expect(TIME_OPTIONS).toHaveLength(96)
    expect(TIME_OPTIONS.slice(0, 3)).toEqual([
      { label: '00:00', value: '00:00' },
      { label: '00:15', value: '00:15' },
      { label: '00:30', value: '00:30' },
    ])
    expect(TIME_OPTIONS.at(-1)).toEqual({ label: '23:45', value: '23:45' })
  })

  it('keeps all times for a future date', () => {
    const now = dayjs('2026-10-18T14:07:00')

    expect(getAvailableTimeOptions('2026-10-19', now)).toHaveLength(96)
  })

  it('removes times that already passed today', () => {
    const now = dayjs('2026-10-18T14:07:00')
    const options = getAvailableTimeOptions('2026-10-18', now)

    expect(options[0]?.value).toBe('14:15')
    expect(isTimeOptionAvailable('2026-10-18', '14:00', now)).toBe(false)
    expect(isTimeOptionAvailable('2026-10-18', '14:15', now)).toBe(true)
  })
})
