import { http, HttpResponse } from 'msw'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

import { server } from '@/test/msw/server'
import { ApiErrorKind } from '@/lib/api'
import { InvitationChannel, RsvpStatus } from '@/services/shared/contract-constants'
import type { guestRepository as GuestRepositoryType } from './guest-repository'

/**
 * MSW-mocked tests for the DIRECT-browser invited_guests repository. Asserted at
 * the PostgREST HTTP boundary; no live DB. See event-repository.test.ts for the
 * module-reset rationale (browser.ts memoizes its client).
 */

const BASE = 'https://db.test'
const GUESTS = `${BASE}/rest/v1/invited_guests`

beforeAll(() => {
  process.env.NEXT_PUBLIC_SUPABASE_URL = BASE
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'anon-test-key'
  server.listen({ onUnhandledRequest: 'error' })
})
afterEach(() => server.resetHandlers())
afterAll(() => {
  server.close()
  delete process.env.NEXT_PUBLIC_SUPABASE_URL
  delete process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
})

let guestRepository: typeof GuestRepositoryType
beforeEach(async () => {
  vi.resetModules()
  ;({ guestRepository } = await import('./guest-repository'))
})

const sampleGuest = {
  id: 'g1',
  event_id: 'e1',
  user_id: 'owner@example.com',
  first_name: 'דנה',
  last_name: 'כהן',
  phone: '0501234567',
  email: 'dana@example.com',
  total_guests: 2,
  adults: 2,
  children: 0,
  veg_adults: 0,
  veg_children: 0,
  vegan_adults: 1,
  vegan_children: 0,
  glatt_adults: 0,
  glatt_children: 0,
  celiac_adults: 0,
  celiac_children: 0,
  allergy_adults: 0,
  allergy_children: 0,
  allergy_note: null,
  table_number: '5',
  status: RsvpStatus.Approved,
  created_at: '2026-01-02T00:00:00Z',
  updated_at: '2026-01-03T00:00:00Z',
  invitation_channel: InvitationChannel.WhatsApp,
}

const GUEST_COLUMNS = [
  'id',
  'event_id',
  'user_id',
  'first_name',
  'last_name',
  'phone',
  'email',
  'total_guests',
  'adults',
  'children',
  'veg_adults',
  'veg_children',
  'vegan_adults',
  'vegan_children',
  'glatt_adults',
  'glatt_children',
  'celiac_adults',
  'celiac_children',
  'allergy_adults',
  'allergy_children',
  'allergy_note',
  'notes',
  'table_number',
  'status',
  'created_at',
  'updated_at',
  'invitation_channel',
]

describe('guestRepository.listGuestsForEvent', () => {
  it('scopes by event_id=eq.<id>, requests the explicit column list, and maps rows 1:1', async () => {
    let requestedUrl = ''
    server.use(
      http.get(GUESTS, ({ request }) => {
        requestedUrl = request.url
        return HttpResponse.json([sampleGuest])
      }),
    )

    const result = await guestRepository.listGuestsForEvent('e1')

    expect(result.ok).toBe(true)
    if (result.ok) {
      expect(result.data).toHaveLength(1)
      expect(result.data[0]).toEqual(sampleGuest)
    }

    const url = new URL(requestedUrl)
    expect(url.pathname).toBe('/rest/v1/invited_guests')
    // event_id is a QUERY SCOPE (which event's guests), not an ownership check.
    expect(url.searchParams.get('event_id')).toBe('eq.e1')
    expect((url.searchParams.get('select') ?? '').split(',')).toEqual(GUEST_COLUMNS)
  })

  it('maps a 403 permission response to ApiErrorKind.Auth', async () => {
    server.use(
      http.get(GUESTS, () =>
        HttpResponse.json({ message: 'permission denied', code: '42501' }, { status: 403 }),
      ),
    )
    const result = await guestRepository.listGuestsForEvent('e1')
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.error.kind).toBe(ApiErrorKind.Auth)
  })
})

describe('guestRepository.createGuest', () => {
  it('POSTs the insert body to /rest/v1/invited_guests and maps the created row', async () => {
    let method = ''
    let body: unknown
    server.use(
      http.post(GUESTS, async ({ request }) => {
        method = request.method
        body = await request.json()
        return HttpResponse.json(sampleGuest)
      }),
    )

    const result = await guestRepository.createGuest({
      event_id: 'e1',
      first_name: 'דנה',
      invitation_channel: InvitationChannel.Sms,
    })

    expect(method).toBe('POST')
    expect(result.ok).toBe(true)
    if (result.ok) expect(result.data.id).toBe('g1')
    expect(body).toEqual({
      event_id: 'e1',
      first_name: 'דנה',
      invitation_channel: InvitationChannel.Sms,
    })
  })
})

describe('guestRepository.updateGuest', () => {
  it('PATCHes /rest/v1/invited_guests?id=eq.<id> with the patch and maps the row', async () => {
    let method = ''
    let requestedUrl = ''
    let body: unknown
    server.use(
      http.patch(GUESTS, async ({ request }) => {
        method = request.method
        requestedUrl = request.url
        body = await request.json()
        return HttpResponse.json({ ...sampleGuest, status: RsvpStatus.Rejected })
      }),
    )

    const result = await guestRepository.updateGuest('g1', { status: RsvpStatus.Rejected })

    expect(method).toBe('PATCH')
    expect(result.ok).toBe(true)
    if (result.ok) expect(result.data.status).toBe(RsvpStatus.Rejected)

    const url = new URL(requestedUrl)
    expect(url.pathname).toBe('/rest/v1/invited_guests')
    expect(url.searchParams.get('id')).toBe('eq.g1')
    expect(body).toEqual({ status: RsvpStatus.Rejected })
  })
})

describe('guestRepository.deleteGuest', () => {
  it('DELETEs /rest/v1/invited_guests?id=eq.<id> and returns ok:null', async () => {
    let method = ''
    let requestedUrl = ''
    server.use(
      http.delete(GUESTS, ({ request }) => {
        method = request.method
        requestedUrl = request.url
        return HttpResponse.json({ id: 'g1' })
      }),
    )

    const result = await guestRepository.deleteGuest('g1')

    expect(method).toBe('DELETE')
    expect(result.ok).toBe(true)
    if (result.ok) expect(result.data).toBeNull()

    const url = new URL(requestedUrl)
    expect(url.pathname).toBe('/rest/v1/invited_guests')
    expect(url.searchParams.get('id')).toBe('eq.g1')
  })

  it('does not report success when RLS hides the row or it no longer exists', async () => {
    server.use(
      http.delete(GUESTS, () =>
        HttpResponse.json({ code: 'PGRST116', message: 'No rows' }, { status: 406 }),
      ),
    )
    const result = await guestRepository.deleteGuest('missing')
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.error.kind).toBe(ApiErrorKind.Contract)
  })

  it('maps a delete permission failure to ApiErrorKind.Auth', async () => {
    server.use(
      http.delete(GUESTS, () =>
        HttpResponse.json({ message: 'permission denied', code: '42501' }, { status: 403 }),
      ),
    )
    const result = await guestRepository.deleteGuest('g1')
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.error.kind).toBe(ApiErrorKind.Auth)
  })
})
