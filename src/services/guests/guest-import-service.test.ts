import { beforeEach, describe, expect, it, vi } from 'vitest'
import { makeGuest } from '@/test/fixtures/guest-list'
import { guestRepository } from './guest-repository'
import { eventRepository } from '@/services/events/event-repository'
import { makeEvent } from '@/test/fixtures/dashboard'
import { saveGuestImport, validateGuestImport } from './guest-import-service'

vi.mock('./guest-repository', () => ({
  guestRepository: { listGuestsForEvent: vi.fn(), createGuest: vi.fn() },
}))
vi.mock('@/services/events/event-repository', () => ({ eventRepository: { getEvent: vi.fn() } }))
beforeEach(() => {
  vi.resetAllMocks()
  vi.mocked(eventRepository.getEvent).mockResolvedValue({
    ok: true,
    data: makeEvent('event-test', '2099-01-01', { event_details: { tableCount: '10' } }),
  })
})
const row = (rowNumber: number, phone = '0501234567') => ({
  rowNumber,
  phone,
  fullName: 'Test אורח',
  tableNumber: '2',
})

describe('guest import', () => {
  it('identifies invalid rows, duplicates in the file and existing country-code equivalents', () => {
    expect(
      validateGuestImport(
        [row(2), row(3, '+972501234567'), row(4, '123'), row(5, '0501234568')],
        [makeGuest('existing', { phone: '972501234568' })],
      ).map((r) => r.status),
    ).toEqual(['ready', 'duplicate', 'invalid', 'duplicate'])
  })
  it('retains each row result after a partial failure and does not write duplicate rows', async () => {
    vi.mocked(guestRepository.listGuestsForEvent).mockResolvedValue({ ok: true, data: [] })
    vi.mocked(guestRepository.createGuest)
      .mockResolvedValueOnce({ ok: true, data: makeGuest('saved') })
      .mockResolvedValueOnce({ ok: false, error: { kind: 'auth', message: 'Denied' } })
    const result = await saveGuestImport('event-test', [row(2), row(3), row(4, '0501234568')])
    expect(result).toMatchObject({
      ok: true,
      data: {
        rows: [{ status: 'saved' }, { status: 'duplicate' }, { status: 'failed' }],
        guests: [{ id: 'saved' }],
      },
    })
    expect(guestRepository.createGuest).toHaveBeenCalledTimes(2)
  })
  it('does not recreate guests on a repeated import', async () => {
    vi.mocked(guestRepository.listGuestsForEvent).mockResolvedValue({
      ok: true,
      data: [makeGuest('saved', { phone: '972501234567' })],
    })
    expect(await saveGuestImport('event-test', [row(2)])).toMatchObject({
      ok: true,
      data: { rows: [{ status: 'duplicate' }], guests: [] },
    })
    expect(guestRepository.createGuest).not.toHaveBeenCalled()
  })
  it('stops after an ambiguous write and leaves the remaining rows unattempted', async () => {
    vi.mocked(guestRepository.listGuestsForEvent).mockResolvedValue({ ok: true, data: [] })
    vi.mocked(guestRepository.createGuest).mockRejectedValueOnce(new Error('network lost'))
    expect(await saveGuestImport('event-test', [row(2), row(3, '0501234568')])).toMatchObject({
      ok: true,
      data: { rows: [{ status: 'unknown' }, { status: 'ready' }] },
    })
    expect(guestRepository.createGuest).toHaveBeenCalledTimes(1)
  })
})

describe('import table capacity', () => {
  it('accepts the last available seat and rejects subsequent contacts at the same table', () => {
    const existing = [
      makeGuest('family', { table_number: '2', status: 'approved', adults: 8, children: 1 }),
    ]
    expect(
      validateGuestImport(
        [row(2), row(3, '0501234568'), { ...row(4, '0501234569'), tableNumber: '11' }],
        existing,
      ).map((r) => r.status),
    ).toEqual(['ready', 'invalid', 'ready'])
  })
  it('accepts more than ten unassigned guests and persists SQL NULL', async () => {
    const rows = Array.from({ length: 12 }, (_, i) => ({
      ...row(i + 2, `05000000${String(i).padStart(2, '0')}`),
      tableNumber: '',
    }))
    expect(validateGuestImport(rows, []).every((entry) => entry.status === 'ready')).toBe(true)
    vi.mocked(guestRepository.listGuestsForEvent).mockResolvedValue({ ok: true, data: [] })
    vi.mocked(guestRepository.createGuest).mockResolvedValue({
      ok: true,
      data: makeGuest('new', { table_number: null }),
    })
    expect((await saveGuestImport('event-test', rows)).ok).toBe(true)
    expect(guestRepository.createGuest).toHaveBeenCalledTimes(12)
    expect(guestRepository.createGuest).toHaveBeenCalledWith(
      expect.objectContaining({ table_number: null }),
    )
  })
})
