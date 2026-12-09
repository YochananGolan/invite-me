import { beforeEach, describe, expect, it, vi } from 'vitest'
import { makeEvent } from '@/test/fixtures/dashboard'
import { makeGuest } from '@/test/fixtures/guest-list'
import { loadGuestList } from './guest-list-service'
const mocks = vi.hoisted(() => ({ dashboard: vi.fn(), event: vi.fn(), guests: vi.fn() }))
vi.mock('@/services/events/dashboard-service', () => ({ loadDashboard: mocks.dashboard }))
vi.mock('@/services/events/event-repository', () => ({
  eventRepository: { getEvent: mocks.event },
}))
vi.mock('./guest-repository', () => ({ guestRepository: { listGuestsForEvent: mocks.guests } }))
beforeEach(() => vi.resetAllMocks())
describe('loadGuestList', () => {
  it('uses the dashboard current event when no explicit event was requested', async () => {
    const result = {
      ok: true,
      data: { event: makeEvent('current', '2099-01-01'), guests: [], isMock: false },
    }
    mocks.dashboard.mockResolvedValue(result)
    expect(await loadGuestList('owner')).toBe(result)
    expect(mocks.dashboard).toHaveBeenCalledWith('owner')
    expect(mocks.event).not.toHaveBeenCalled()
  })
  it('loads only the explicitly requested owned event and its guests', async () => {
    const event = makeEvent('requested', '2099-01-01')
    const guests = [makeGuest('one')]
    mocks.event.mockResolvedValue({ ok: true, data: event })
    mocks.guests.mockResolvedValue({ ok: true, data: guests })
    expect(await loadGuestList('owner', 'requested')).toEqual({
      ok: true,
      data: { event, guests, isMock: false },
    })
    expect(mocks.guests).toHaveBeenCalledWith('requested')
    expect(mocks.dashboard).not.toHaveBeenCalled()
  })
  it('does not fall back to another event when the requested event is missing or inaccessible', async () => {
    mocks.event.mockResolvedValue({ ok: true, data: null })
    expect(await loadGuestList('owner', 'other')).toEqual({
      ok: true,
      data: { event: null, guests: [], isMock: false },
    })
    expect(mocks.guests).not.toHaveBeenCalled()
    expect(mocks.dashboard).not.toHaveBeenCalled()
  })
  it('propagates event and guest loading errors', async () => {
    const failure = { ok: false, error: { kind: 'auth', message: 'Denied' } }
    mocks.event.mockResolvedValue(failure)
    expect(await loadGuestList('owner', 'event')).toBe(failure)
    mocks.event.mockResolvedValue({ ok: true, data: makeEvent('event', '2099-01-01') })
    mocks.guests.mockResolvedValue(failure)
    expect(await loadGuestList('owner', 'event')).toBe(failure)
  })
})
