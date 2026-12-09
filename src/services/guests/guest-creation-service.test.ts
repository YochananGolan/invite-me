import { beforeEach, describe, expect, it, vi } from 'vitest'
import { makeGuest } from '@/test/fixtures/guest-list'
import { guestRepository } from './guest-repository'
import { eventRepository } from '@/services/events/event-repository'
import { makeEvent } from '@/test/fixtures/dashboard'
import {
  createGuestSampleWorkbook,
  isValidGuestInput,
  normalizeGuestPhone,
  parseGuestWorkbook,
  parseGuestImport,
  addEventGuest,
  updateEventGuest,
} from './guest-creation-service'

vi.mock('./guest-repository', () => ({
  guestRepository: { listGuestsForEvent: vi.fn(), createGuest: vi.fn(), updateGuest: vi.fn() },
}))
vi.mock('@/services/events/event-repository', () => ({ eventRepository: { getEvent: vi.fn() } }))
beforeEach(() => {
  vi.resetAllMocks()
  vi.mocked(eventRepository.getEvent).mockResolvedValue({
    ok: true,
    data: makeEvent('event-test', '2099-01-01', { event_details: { tableCount: '10' } }),
  })
})

describe('guest changes', () => {
  const input = { fullName: 'דנה Test', tableNumber: '4', phone: '0501234567' }
  it('rejects invalid input before reading or writing guests', async () => {
    expect(await addEventGuest('event-test', { ...input, phone: '123' })).toMatchObject({
      ok: false,
      error: { code: 'INVALID_GUEST' },
    })
    expect(guestRepository.listGuestsForEvent).not.toHaveBeenCalled()
    expect(guestRepository.createGuest).not.toHaveBeenCalled()
  })
  it('rejects an existing phone regardless of country-code formatting', async () => {
    vi.mocked(guestRepository.listGuestsForEvent).mockResolvedValue({
      ok: true,
      data: [makeGuest('existing', { phone: '+972 50-1234567' })],
    })
    expect(await addEventGuest('event-test', input)).toMatchObject({
      ok: false,
      error: { code: 'DUPLICATE_GUEST' },
    })
    expect(guestRepository.createGuest).not.toHaveBeenCalled()
  })
  it('edits the same ID without replacing RSVP or messaging fields', async () => {
    const guest = makeGuest('existing', { phone: '0501234567', status: 'approved' })
    vi.mocked(guestRepository.listGuestsForEvent).mockResolvedValue({ ok: true, data: [guest] })
    vi.mocked(guestRepository.updateGuest).mockResolvedValue({ ok: true, data: guest })
    expect(await updateEventGuest('event-test', guest.id, input)).toMatchObject({ ok: true })
    expect(guestRepository.updateGuest).toHaveBeenCalledWith(guest.id, {
      first_name: 'דנה',
      last_name: 'Test',
      phone: '0501234567',
    })
  })
  it('does not update a guest outside the selected event', async () => {
    vi.mocked(guestRepository.listGuestsForEvent).mockResolvedValue({ ok: true, data: [] })
    expect(await updateEventGuest('event-test', 'foreign', input)).toMatchObject({
      ok: false,
      error: { code: 'GUEST_NOT_FOUND' },
    })
    expect(guestRepository.updateGuest).not.toHaveBeenCalled()
  })
})

describe('guest Excel import contract', () => {
  it('rejects missing headers rather than silently dropping the first guest', async () => {
    await expect(parseGuestImport(new File(['דנה,3,0501234567'], 'guests.csv'))).rejects.toThrow(
      'template header',
    )
  })
  it('reads UTF-8 CSV with quoted names, leading zeroes and original row numbers', async () => {
    const file = new File(
      ['\ufeffשם מלא,מס׳ שולחן,טלפון\n"דנה, Test",3,0501234567\n,,\nישראל,4,+972501234568'],
      'guests.csv',
    )
    expect(await parseGuestImport(file)).toEqual([
      { rowNumber: 2, fullName: 'דנה, Test', tableNumber: '3', phone: '0501234567' },
      { rowNumber: 4, fullName: 'ישראל', tableNumber: '4', phone: '+972501234568' },
    ])
  })
  it('normalizes a legacy nine-digit Israeli mobile number', () => {
    expect(normalizeGuestPhone('52-123 4567')).toBe('0521234567')
    expect(isValidGuestInput({ fullName: 'דנה כהן', tableNumber: '3', phone: '52-123 4567' })).toBe(
      true,
    )
    expect(isValidGuestInput({ fullName: 'דנה כהן', tableNumber: '3', phone: '123' })).toBe(false)
  })

  it('round trips the downloadable workbook with legacy A/B/C column order', async () => {
    const sample = await createGuestSampleWorkbook()
    const file = new File([sample], 'sample.xlsx', { type: sample.type })
    const guests = await parseGuestWorkbook(file)
    expect(guests).toEqual([{ fullName: 'ישראל ישראלי', tableNumber: '1', phone: '0501234567' }])
  })
})

describe('table capacity on manual guest changes', () => {
  const input = { fullName: 'Test Guest', phone: '0501234567', tableNumber: '4' }
  it('blocks a new guest at a full table before creating a record', async () => {
    vi.mocked(guestRepository.listGuestsForEvent).mockResolvedValue({
      ok: true,
      data: [
        makeGuest('family', { table_number: '4', adults: 7, children: 3, status: 'approved' }),
      ],
    })
    expect(await addEventGuest('event-test', input)).toMatchObject({
      ok: false,
      error: { code: 'TABLE_CAPACITY_EXCEEDED' },
    })
    expect(guestRepository.createGuest).not.toHaveBeenCalled()
  })
  it('preserves seating when identity input contains another table', async () => {
    vi.mocked(guestRepository.listGuestsForEvent).mockResolvedValue({
      ok: true,
      data: [
        makeGuest('family', { table_number: '4', adults: 8, status: 'approved' }),
        makeGuest('moving', {
          table_number: '3',
          adults: 2,
          children: 1,
          status: 'approved',
          phone: input.phone,
        }),
      ],
    })
    vi.mocked(guestRepository.updateGuest).mockResolvedValue({
      ok: true,
      data: makeGuest('moving'),
    })
    expect(await updateEventGuest('event-test', 'moving', input)).toMatchObject({ ok: true })
    expect(guestRepository.updateGuest).toHaveBeenCalledWith('moving', {
      first_name: 'Test',
      last_name: 'Guest',
      phone: input.phone,
    })
  })
  it('allows the tenth seat and ignores declined headcount', async () => {
    const guests = [
      makeGuest('family', { table_number: '4', adults: 9, status: 'approved' }),
      makeGuest('declined', { table_number: '4', adults: 10, status: 'rejected' }),
    ]
    vi.mocked(guestRepository.listGuestsForEvent).mockResolvedValue({ ok: true, data: guests })
    vi.mocked(guestRepository.createGuest).mockResolvedValue({ ok: true, data: makeGuest('new') })
    expect((await addEventGuest('event-test', input)).ok).toBe(true)
    expect(guestRepository.createGuest).toHaveBeenCalledOnce()
  })
  it('accepts a positive table number independently of the legacy event count', async () => {
    vi.mocked(guestRepository.listGuestsForEvent).mockResolvedValue({ ok: true, data: [] })
    vi.mocked(guestRepository.createGuest).mockResolvedValue({ ok: true, data: makeGuest('new') })
    expect(await addEventGuest('event-test', { ...input, tableNumber: '11' })).toMatchObject({
      ok: true,
    })
    expect(guestRepository.createGuest).toHaveBeenCalledWith(
      expect.objectContaining({ table_number: '11' }),
    )
  })
  it('adds an unassigned guest even when other unassigned guests exceed ten people', async () => {
    vi.mocked(guestRepository.listGuestsForEvent).mockResolvedValue({
      ok: true,
      data: [makeGuest('family', { table_number: null, adults: 20 })],
    })
    vi.mocked(guestRepository.createGuest).mockResolvedValue({
      ok: true,
      data: makeGuest('new', { table_number: null }),
    })
    expect((await addEventGuest('event-test', { ...input, tableNumber: '' })).ok).toBe(true)
    expect(guestRepository.createGuest).toHaveBeenCalledWith(
      expect.objectContaining({ table_number: null }),
    )
  })
  it.each(['0', '-1', '1.5', 'abc', '1000000'])(
    'rejects malformed assigned table %s',
    async (tableNumber) => {
      expect((await addEventGuest('event-test', { ...input, tableNumber })).ok).toBe(false)
      expect(guestRepository.createGuest).not.toHaveBeenCalled()
    },
  )
})

describe('strict guest spreadsheet schema', () => {
  it('round trips an unassigned guest with the table column present but blank', async () => {
    const file = await createGuestSampleWorkbook([makeGuest('unassigned', { table_number: null })])
    const rows = await parseGuestWorkbook(new File([file], 'unassigned.xlsx'))
    const row = rows[0]
    if (!row) throw new Error('Expected the exported guest')
    expect(row.tableNumber).toBe('')
    expect(isValidGuestInput(row)).toBe(true)
  })
  it.each([
    'שם מלא,מס׳ שולחן,טלפון,הערה\nTest,1,0501234567,extra',
    'טלפון,מס׳ שולחן,שם מלא\n0501234567,1,Test',
    'שם מלא,מספר שולחן,טלפון\nTest,1,0501234567',
  ])('rejects changed headers or extra columns', async (csv) => {
    await expect(parseGuestImport(new File([csv], 'guests.csv'))).rejects.toThrow('template header')
  })
  it('exports actual guests in the same importable format, preserving phone zeroes', async () => {
    const guests = [
      makeGuest('one', {
        first_name: 'דנה',
        last_name: 'Test',
        table_number: '4',
        phone: '0501234567',
      }),
    ]
    const file = await createGuestSampleWorkbook(guests)
    expect(await parseGuestWorkbook(new File([file], 'export.xlsx'))).toEqual([
      { fullName: 'דנה Test', tableNumber: '4', phone: '0501234567' },
    ])
  })
})
