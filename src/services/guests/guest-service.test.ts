import { http, HttpResponse } from 'msw'
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest'

import { server } from '@/test/msw/server'
import { ApiErrorKind } from '@/lib/api'
import { RsvpStatus } from '@/services/shared/contract-constants'
import { guestService } from './guest-service'

beforeAll(() => {
  process.env.NEXT_PUBLIC_API_BASE_URL = 'http://backend.local'
  server.listen({ onUnhandledRequest: 'error' })
})
afterEach(() => server.resetHandlers())
afterAll(() => {
  server.close()
  delete process.env.NEXT_PUBLIC_API_BASE_URL
})

const BASE = 'http://backend.local'

describe('guestService.getRsvp', () => {
  it('parses the { guest, eventDetails, invitationUrl } shape and sends query params', async () => {
    let url = ''
    server.use(
      http.get(`${BASE}/api/guest-rsvp`, ({ request }) => {
        url = request.url
        return HttpResponse.json({
          guest: { id: 'g1', event_id: 'e1', status: 'pending' },
          eventDetails: { hallName: 'Hall' },
          invitationUrl: 'https://cdn/x.png',
        })
      }),
    )
    const result = await guestService.getRsvp({ eventId: 'e1', guestId: 'g1' })
    expect(result.ok).toBe(true)
    if (result.ok) {
      expect(result.data.guest.id).toBe('g1')
      expect(result.data.invitationUrl).toBe('https://cdn/x.png')
    }
    expect(url).toContain('eventId=e1')
    expect(url).toContain('guestId=g1')
  })

  it('maps a 404 to kind:http', async () => {
    server.use(
      http.get(`${BASE}/api/guest-rsvp`, () =>
        HttpResponse.json({ error: 'Guest not found' }, { status: 404 }),
      ),
    )
    const result = await guestService.getRsvp({ eventId: 'e1', guestId: 'nope' })
    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.error.kind).toBe(ApiErrorKind.Http)
      expect(result.error.status).toBe(404)
    }
  })
})

describe('guestService.submitRsvp', () => {
  it('parses { success, data } and posts the body', async () => {
    let body: unknown
    server.use(
      http.post(`${BASE}/api/guest-rsvp`, async ({ request }) => {
        body = await request.json()
        return HttpResponse.json({ success: true, data: { id: 'g1', status: 'approved' } })
      }),
    )
    const result = await guestService.submitRsvp({
      eventId: 'e1',
      guestId: 'g1',
      status: RsvpStatus.Approved,
      adults: 2,
    })
    expect(result.ok).toBe(true)
    if (result.ok) expect(result.data.data.status).toBe('approved')
    expect(body).toMatchObject({ eventId: 'e1', guestId: 'g1', status: 'approved', adults: 2 })
  })

  it('fires the submission exactly once (mutation is never auto-retried)', async () => {
    // A failing (5xx) response is retryable for GETs but a mutation without an
    // idempotency key must NOT retry — assert the request count stays at 1.
    let count = 0
    server.use(
      http.post(`${BASE}/api/guest-rsvp`, () => {
        count += 1
        return HttpResponse.json({ error: 'boom' }, { status: 500 })
      }),
    )
    const result = await guestService.submitRsvp({
      eventId: 'e1',
      guestId: 'g1',
      status: RsvpStatus.Rejected,
    })
    expect(result.ok).toBe(false)
    expect(count).toBe(1)
  })
})
