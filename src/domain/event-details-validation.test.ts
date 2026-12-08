import { describe, expect, it } from 'vitest'

import { createEventDraft, EMPTY_EVENT_DETAILS } from './event-draft'
import { getEventDetailsErrors } from './event-details-validation'
import { EVENT_TYPES } from './event-types'

describe('event detail length limits', () => {
  it.each(Object.keys(EMPTY_EVENT_DETAILS).filter((field) => field !== 'tableCount'))(
    'accepts 255 and rejects 256 characters in %s',
    (field) => {
      const draft = createEventDraft('חתונה', 'test')
      draft.details.brideName = 'אור'
      draft.details.groomName = 'Alex'
      const key = field as keyof typeof draft.details
      draft.details[key] = (key === 'tableCount' ? '1' : 'א').repeat(255)
      expect(getEventDetailsErrors(draft)[key]).toBeUndefined()
      draft.details[key] += 'ב'
      expect(getEventDetailsErrors(draft)[key]).toBe('tooLong')
    },
  )
})

describe('legacy table count is not a form requirement', () => {
  it.each(EVENT_TYPES)('accepts missing and legacy counts for %s', (eventType) => {
    const draft = createEventDraft(eventType, 'test')
    for (const value of ['', '0', '-1', '1.5', 'abc', '1'.repeat(256)]) {
      draft.details.tableCount = value
      expect(getEventDetailsErrors(draft).tableCount).toBeUndefined()
    }
  })
})
