import { beforeEach, describe, expect, it, vi } from 'vitest'
import { loadDashboard, finalizeSentEvent } from './dashboard-service'
import { makeEvent } from '@/test/fixtures/dashboard'

const mocks = vi.hoisted(() => ({
  list: vi.fn(),
  update: vi.fn(),
  guests: vi.fn(),
  getSettings: vi.fn(),
  saveSettings: vi.fn(),
  mockComplete: vi.fn(),
}))
vi.mock('./event-repository', () => ({
  eventRepository: { listMyEvents: mocks.list, updateEvent: mocks.update },
}))
vi.mock('@/services/guests/guest-repository', () => ({
  guestRepository: { listGuestsForEvent: mocks.guests },
}))
vi.mock('@/services/settings/user-settings-repository', () => ({
  userSettingsRepository: {
    getMySettings: mocks.getSettings,
    upsertMySettings: mocks.saveSettings,
  },
}))
vi.mock('@/services/development/local-provider-mocks', () => ({
  isLocalMockFlowComplete: mocks.mockComplete,
}))

beforeEach(() => {
  vi.resetAllMocks()
  mocks.guests.mockResolvedValue({ ok: true, data: [] })
  mocks.getSettings.mockResolvedValue({ ok: true, data: { active_event_id: 'current' } })
  mocks.saveSettings.mockResolvedValue({ ok: true, data: {} })
  mocks.update.mockImplementation(async (id, patch) => {
    const listed = await mocks.list.mock.results.at(-1)?.value
    const original = listed?.data.find((event: { id: string }) => event.id === id)
    return { ok: true, data: { ...original, ...patch } }
  })
})

describe('dashboard service', () => {
  it('promotes a dated wizard event and loads its guests before payment', async () => {
    mocks.list.mockResolvedValue({
      ok: true,
      data: [
        makeEvent('draft', '2099-01-01', {
          status: 'draft',
          event_details: { date: '2099-01-01', progress_step: 3 },
        }),
      ],
    })
    expect(await loadDashboard('test-owner')).toMatchObject({
      ok: true,
      data: { event: { id: 'draft', status: 'active' }, guests: [], isMock: false },
    })
    expect(mocks.update).toHaveBeenCalledExactlyOnceWith('draft', { status: 'active' })
    expect(mocks.guests).toHaveBeenCalledWith('draft')
  })
  it('loads current-event guests and demotes the other active event', async () => {
    mocks.list.mockResolvedValue({
      ok: true,
      data: [makeEvent('current', '2099-01-01'), makeEvent('other', '2099-02-01')],
    })
    const result = await loadDashboard('test-owner')
    expect(result.ok && result.data.event?.id).toBe('current')
    expect(mocks.update).toHaveBeenCalledExactlyOnceWith('other', { status: 'draft' })
    expect(mocks.guests).toHaveBeenCalledWith('current')
  })
  it('applies the same date lifecycle to locally completed events', async () => {
    mocks.mockComplete.mockReturnValue(true)
    mocks.list.mockResolvedValue({
      ok: true,
      data: [
        makeEvent('mock', '2099-01-01', {
          status: 'draft',
          event_details: { date: '2099-01-01', progress_step: 4, local_mock_checkout: true },
        }),
      ],
    })
    const result = await loadDashboard('test-owner')
    expect(result.ok && result.data.isMock).toBe(true)
    expect(mocks.update).toHaveBeenCalledWith('mock', { status: 'active' })
    expect(mocks.saveSettings).toHaveBeenCalledWith({
      user_id: 'test-owner',
      active_event_id: 'mock',
    })
  })
  it('stops finalization without changing another active event', async () => {
    mocks.list.mockResolvedValue({ ok: true, data: [makeEvent('other', '2099-01-01')] })
    mocks.update.mockResolvedValue({
      ok: false,
      error: { kind: 'network', message: 'Unavailable' },
    })
    const result = await finalizeSentEvent(makeEvent('new', '2099-01-01'))
    expect(result.ok).toBe(false)
    expect(mocks.update).not.toHaveBeenCalled()
    expect(!result.ok && result.error.code).toBe('ACTIVE_EVENT_EXISTS')
  })
})
