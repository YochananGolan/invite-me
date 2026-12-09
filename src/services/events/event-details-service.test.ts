import { beforeEach, describe, expect, it, vi } from 'vitest'
import { makeEvent } from '@/test/fixtures/dashboard'
import { eventDetailsDraft, saveEventDetails } from './event-details-service'
const mocks = vi.hoisted(() => ({ get: vi.fn(), update: vi.fn() }))
vi.mock('./event-repository', () => ({
  eventRepository: { getEvent: mocks.get, updateEvent: mocks.update },
}))
beforeEach(() => vi.resetAllMocks())
const event = makeEvent('event-test', '2099-01-01', {
  event_details: {
    brideName: 'Test',
    groomName: 'Guest',
    tableCount: '5',
    date: '2099-01-01',
    invitation_document: { version: 1 },
    progress_step: 5,
  },
})
describe('saved event details', () => {
  it('preserves invitation data and checkpoints while saving only the form fields', async () => {
    const draft = eventDetailsDraft(event)
    if (!draft) throw new Error('Expected supported event')
    draft.details.brideName = 'Updated'
    draft.details.tableCount = ''
    mocks.get.mockResolvedValue({ ok: true, data: event })
    mocks.update.mockResolvedValue({ ok: true, data: event })
    await saveEventDetails('test-owner', event.id, draft)
    expect(mocks.update).toHaveBeenCalledWith(event.id, {
      event_details: { ...event.event_details, ...draft.details, tableCount: '5' },
    })
  })
  it('rejects inaccessible events and invalid fields without writing', async () => {
    const draft = eventDetailsDraft(event)
    if (!draft) throw new Error('Expected supported event')
    mocks.get.mockResolvedValue({ ok: true, data: { ...event, user_id: 'another-owner' } })
    expect((await saveEventDetails('test-owner', event.id, draft)).ok).toBe(false)
    draft.details.brideName = ''
    expect((await saveEventDetails('test-owner', event.id, draft)).ok).toBe(false)
    expect(mocks.update).not.toHaveBeenCalled()
  })
  it('loads supported legacy aliases and rejects unknown event types', () => {
    expect(
      eventDetailsDraft({
        ...event,
        event_details: {
          event_date: '12.12.2099',
          event_time: '19:30',
          hall_name: 'Test Hall',
          table_count: 30,
        },
      })?.details,
    ).toMatchObject({ date: '2099-12-12', time: '19:30', hallName: 'Test Hall', tableCount: '30' })
    expect(eventDetailsDraft({ ...event, event_type: 'unsupported' })).toBeNull()
  })
})
