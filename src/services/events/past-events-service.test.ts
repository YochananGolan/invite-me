import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { listPastEvents } from './past-events-service'
import { eventRepository } from './event-repository'
import { makeEvent } from '@/test/fixtures/dashboard'
vi.mock('./event-repository', () => ({ eventRepository: { listMyEvents: vi.fn() } }))
beforeEach(() => {
  vi.resetAllMocks()
  vi.useFakeTimers()
  vi.setSystemTime(new Date('2026-11-25T12:00:00Z'))
})
afterEach(() => vi.useRealTimers())
describe('past events owned by the current account', () => {
  it('includes every inactive status and past-date record, excluding the current active event', async () => {
    const archived = makeEvent('archived', '2026-11-30', { status: 'archived' })
    const draft = makeEvent('draft', '2026-11-30', { status: 'draft' })
    const ended = makeEvent('ended', '2026-11-24')
    vi.mocked(eventRepository.listMyEvents).mockResolvedValue({
      ok: true,
      data: [makeEvent('active', '2026-11-30'), archived, draft, ended],
    })
    expect(await listPastEvents()).toEqual({ ok: true, data: [archived, draft, ended] })
    expect(eventRepository.listMyEvents).toHaveBeenCalledExactlyOnceWith()
  })
  it('propagates repository failure instead of presenting an empty archive', async () => {
    const failure = { ok: false as const, error: { kind: 'auth' as const, message: 'Denied' } }
    vi.mocked(eventRepository.listMyEvents).mockResolvedValue(failure)
    expect(await listPastEvents()).toEqual(failure)
  })
})
