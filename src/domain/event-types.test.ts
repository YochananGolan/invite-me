import { describe, expect, it } from 'vitest'

import { EVENT_TYPES, EVENT_TYPE_GRID_ORDER, isEventType } from './event-types'

describe('EVENT_TYPES', () => {
  it('equals the 10 legacy DB event_type values in legacy order', () => {
    expect(EVENT_TYPES).toEqual([
      'חתונה',
      'חינה',
      'מסיבת אירוסין',
      'בר מצווה',
      'בת מצווה',
      'ברית',
      'בריתה',
      'יום הולדת',
      'אירוע עסקי',
      'הפרשת חלה',
    ])
  })
})

describe('EVENT_TYPE_GRID_ORDER', () => {
  it('equals the Figma 2x5 display order (row1 then row2)', () => {
    expect(EVENT_TYPE_GRID_ORDER).toEqual([
      'בת מצווה',
      'בר מצווה',
      'מסיבת אירוסין',
      'חינה',
      'חתונה',
      'הפרשת חלה',
      'אירוע עסקי',
      'יום הולדת',
      'בריתה',
      'ברית',
    ])
  })

  it('is a permutation of EVENT_TYPES — same 10 members, no extras or duplicates', () => {
    expect(EVENT_TYPE_GRID_ORDER).toHaveLength(EVENT_TYPES.length)
    expect(new Set(EVENT_TYPE_GRID_ORDER).size).toBe(EVENT_TYPE_GRID_ORDER.length)
    expect([...EVENT_TYPE_GRID_ORDER].sort()).toEqual([...EVENT_TYPES].sort())
  })
})

describe('isEventType', () => {
  it('accepts every canonical event type', () => {
    for (const eventType of EVENT_TYPES) expect(isEventType(eventType)).toBe(true)
  })

  it('rejects missing and unknown query values', () => {
    expect(isEventType(undefined)).toBe(false)
    expect(isEventType('מסיבת הפתעה')).toBe(false)
  })
})
