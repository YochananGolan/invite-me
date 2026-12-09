import { act, renderHook } from '@testing-library/react'
import { beforeEach, expect, it } from 'vitest'
import { createEventDraft } from '@/domain/event-draft'
import { saveEventDraft } from '@/services/event-draft/event-draft-session'
import { useEventDraft } from './use-event-draft'

beforeEach(() => sessionStorage.clear())

it('starts with empty details even when the same template has an old checkpoint', () => {
  const previous = createEventDraft('חתונה', 'template-1')
  previous.details.brideName = 'Previous'
  saveEventDraft(previous)
  const { result } = renderHook(() => useEventDraft())
  act(() => {
    result.current.startDraft('חתונה', 'template-1')
  })
  expect(result.current.draft?.details.brideName).toBe('')
})
