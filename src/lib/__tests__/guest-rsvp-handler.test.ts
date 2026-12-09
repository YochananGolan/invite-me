import { beforeEach, describe, expect, it, vi } from 'vitest'
import handler from '@/pages/api/guest-rsvp'

const mocks = vi.hoisted(() => ({
  client: vi.fn(),
  fetch: vi.fn(),
  update: vi.fn(),
  eq: vi.fn(),
  select: vi.fn(),
  single: vi.fn(),
}))
vi.mock('@/lib/supabase/server', () => ({ createServiceRoleClient: mocks.client }))
vi.mock('@/lib/fetchGuestRsvp', () => ({ fetchGuestRsvpData: mocks.fetch }))
function response() {
  const res = {
    statusCode: 200,
    body: undefined as unknown,
    setHeader: vi.fn(),
    status: vi.fn(),
    json: vi.fn(),
    end: vi.fn(),
  }
  res.status.mockImplementation((code: number) => {
    res.statusCode = code
    return res
  })
  res.json.mockImplementation((body: unknown) => {
    res.body = body
    return res
  })
  return res
}
beforeEach(() => {
  vi.resetAllMocks()
  const chain = { update: mocks.update, eq: mocks.eq, select: mocks.select, single: mocks.single }
  mocks.client.mockReturnValue({ from: () => chain })
  mocks.update.mockReturnValue(chain)
  mocks.eq.mockReturnValue(chain)
  mocks.select.mockReturnValue(chain)
  mocks.single.mockResolvedValue({ data: { id: 'guest', status: 'approved' }, error: null })
})
describe('public RSVP API', () => {
  it('stores validated groups and derives compatible counts and text on the server', async () => {
    const res = response()
    const allergy_details = [{ id: 'a', note: ' Test nuts, milk ', adults: 1, children: 0 }]
    await handler(
      {
        method: 'POST',
        query: {},
        body: {
          eventId: 'event',
          guestId: 'guest',
          status: 'approved',
          adults: 1,
          allergy_adults: 0,
          allergy_note: 'Ignored summary',
          allergy_details,
        },
      },
      res,
    )
    expect(res.statusCode).toBe(200)
    expect(mocks.update).toHaveBeenCalledWith(
      expect.objectContaining({
        allergy_adults: 1,
        allergy_note: 'Test nuts, milk',
        allergy_details: [{ id: 'a', note: 'Test nuts, milk', adults: 1, children: 0 }],
      }),
    )
  })
  it.each([
    { allergy_adults: 1, allergy_note: ' ' },
    { allergy_details: [{ id: 'a', note: '', adults: 1, children: 0 }] },
    { allergy_details: [{ id: 'a', note: 'Test', adults: -1, children: 0 }] },
    { allergy_details: [{ id: 'a', note: 'Test', adults: 0, children: 1 }] },
    { allergy_details: [{ id: 'a', note: 'x'.repeat(2001), adults: 1, children: 0 }] },
    {
      allergy_details: Array.from({ length: 11 }, (_, i) => ({
        id: String(i),
        note: '',
        adults: 0,
        children: 0,
      })),
    },
    {
      allergy_details: [
        { id: 'a', note: 'Test', adults: 1, children: 0 },
        { id: 'b', note: 'Test', adults: 1, children: 0 },
      ],
    },
    {
      allergy_details: [
        { id: 'a', note: 'Test', adults: 0, children: 0 },
        { id: 'a', note: 'Test', adults: 0, children: 0 },
      ],
    },
  ])('rejects invalid allergy input before accessing the database: %j', async (details) => {
    const res = response()
    await handler(
      {
        method: 'POST',
        query: {},
        body: { eventId: 'event', guestId: 'guest', status: 'approved', adults: 1, ...details },
      },
      res,
    )
    expect(res.statusCode).toBe(400)
    expect(mocks.client).not.toHaveBeenCalled()
  })
  it('accepts one attendee with multiple dietary requirements', async () => {
    const res = response()
    await handler(
      {
        method: 'POST',
        query: {},
        body: {
          eventId: 'event',
          guestId: 'guest',
          status: 'approved',
          adults: 1,
          children: 0,
          celiac_adults: 1,
          allergy_adults: 1,
          allergy_note: 'Test allergy',
        },
      },
      res,
    )
    expect(res.statusCode).toBe(200)
    expect(mocks.update).toHaveBeenCalledWith(
      expect.objectContaining({ adults: 1, celiac_adults: 1, allergy_adults: 1 }),
    )
  })
  it.each([
    { adults: -1 },
    { adults: 1.5 },
    { adults: 1, veg_adults: 2 },
    { adults: true },
    { adults: 100 },
  ])('rejects invalid counts before creating a privileged client: %j', async (counts) => {
    const res = response()
    await handler(
      {
        method: 'POST',
        query: {},
        body: { eventId: 'event', guestId: 'guest', status: 'approved', ...counts },
      },
      res,
    )
    expect(res.statusCode).toBe(400)
    expect(mocks.client).not.toHaveBeenCalled()
  })
  it('scopes an update to both IDs and prevents shared caching', async () => {
    const res = response()
    await handler(
      {
        method: 'POST',
        query: {},
        body: { eventId: 'event', guestId: 'guest', status: 'approved', adults: 2 },
      },
      res,
    )
    expect(res.statusCode).toBe(200)
    expect(mocks.eq.mock.calls).toEqual([
      ['id', 'guest'],
      ['event_id', 'event'],
    ])
    expect(res.setHeader).toHaveBeenCalledWith('Cache-Control', 'private, no-store, max-age=0')
  })
  it('clears counts and preferences on rejection', async () => {
    const res = response()
    await handler(
      {
        method: 'POST',
        query: {},
        body: {
          eventId: 'event',
          guestId: 'guest',
          status: 'rejected',
          adults: 2,
          veg_adults: 1,
          allergy_note: 'old note',
        },
      },
      res,
    )
    expect(mocks.update).toHaveBeenCalledWith(
      expect.objectContaining({
        status: 'rejected',
        adults: 0,
        veg_adults: 0,
        allergy_note: '',
        allergy_details: [],
      }),
    )
  })
  it('returns an unavailable guest as 404', async () => {
    mocks.fetch.mockResolvedValue({ error: 'Guest not found' })
    const res = response()
    await handler({ method: 'GET', query: { eventId: 'event', guestId: 'missing' } }, res)
    expect(res.statusCode).toBe(404)
  })
})
