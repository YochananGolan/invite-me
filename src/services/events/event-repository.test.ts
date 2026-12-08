import { http, HttpResponse } from 'msw'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

import { server } from '@/test/msw/server'
import { ApiErrorKind } from '@/lib/api'
import { EventStatus } from '@/services/shared/contract-constants'
import type { eventRepository as EventRepositoryType } from './event-repository'

/**
 * MSW-mocked tests for the DIRECT-browser events repository. Everything is
 * asserted at the PostgREST HTTP boundary (`https://db.test/rest/v1/events`) —
 * there is NO live database (docs/data-model.md §11). The Supabase browser
 * factory reads NEXT_PUBLIC_SUPABASE_* at module scope and memoizes the client,
 * so each test resets modules and dynamically imports the repository AFTER the
 * fake env is in place.
 */

const BASE = 'https://db.test'
const EVENTS = `${BASE}/rest/v1/events`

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

let eventRepository: typeof EventRepositoryType
beforeEach(async () => {
  // Fresh module graph so browser.ts re-reads env and drops its memoized client.
  vi.resetModules()
  ;({ eventRepository } = await import('./event-repository'))
})

const sampleRow = {
  id: 'e1',
  user_id: 'owner@example.com',
  event_type: 'חתונה',
  event_details: { hallName: 'Hall' },
  invitation_path: 'invites/e1.png',
  allowed_guests: 120,
  selected_plan: 'premium',
  status: EventStatus.Active,
  created_at: '2026-01-01T00:00:00Z',
  messages_sent_count: 3,
  reminder_sent_at: null,
  additional_packages: 1,
  whatsapp_group_id: 'wg1',
  whatsapp_group_invite_link: 'https://chat/x',
  whatsapp_group_name: 'Group',
}

describe('eventRepository.listMyEvents', () => {
  it('hits /rest/v1/events, requests the explicit column list ordered by created_at desc, and sends NO user_id filter', async () => {
    let requestedUrl = ''
    server.use(
      http.get(EVENTS, ({ request }) => {
        requestedUrl = request.url
        return HttpResponse.json([sampleRow])
      }),
    )

    const result = await eventRepository.listMyEvents()

    expect(result.ok).toBe(true)
    if (result.ok) {
      expect(result.data).toHaveLength(1)
      // Row maps 1:1 to EventRow (exact columns/types).
      expect(result.data[0]).toEqual(sampleRow)
    }

    const url = new URL(requestedUrl)
    expect(url.pathname).toBe('/rest/v1/events')
    const select = url.searchParams.get('select') ?? ''
    expect(select.split(',')).toEqual([
      'id',
      'user_id',
      'event_type',
      'event_details',
      'invitation_path',
      'allowed_guests',
      'selected_plan',
      'status',
      'created_at',
      'messages_sent_count',
      'reminder_sent_at',
      'additional_packages',
      'whatsapp_group_id',
      'whatsapp_group_invite_link',
      'whatsapp_group_name',
    ])
    expect(url.searchParams.get('order')).toBe('created_at.desc')
    // Ownership is enforced by RLS, NOT a client-side user_id filter.
    expect(url.searchParams.has('user_id')).toBe(false)
  })

  it('returns an empty array when the owner has no events', async () => {
    server.use(http.get(EVENTS, () => HttpResponse.json([])))
    const result = await eventRepository.listMyEvents()
    expect(result.ok).toBe(true)
    if (result.ok) expect(result.data).toEqual([])
  })

  it('maps a 403 RLS/permission response to ApiErrorKind.Auth', async () => {
    server.use(
      http.get(EVENTS, () =>
        HttpResponse.json(
          { message: 'permission denied for table events', code: '42501' },
          { status: 403 },
        ),
      ),
    )
    const result = await eventRepository.listMyEvents()
    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.error.kind).toBe(ApiErrorKind.Auth)
      expect(result.error.code).toBe('42501')
    }
  })
})

describe('eventRepository.getEvent', () => {
  it('filters by id=eq.<id> and maps the single row', async () => {
    let requestedUrl = ''
    server.use(
      http.get(EVENTS, ({ request }) => {
        requestedUrl = request.url
        return HttpResponse.json(sampleRow)
      }),
    )

    const result = await eventRepository.getEvent('e1')

    expect(result.ok).toBe(true)
    if (result.ok) expect(result.data).toEqual(sampleRow)

    const url = new URL(requestedUrl)
    expect(url.pathname).toBe('/rest/v1/events')
    expect(url.searchParams.get('id')).toBe('eq.e1')
    expect(url.searchParams.has('user_id')).toBe(false)
  })

  it('returns null when no row matches (maybeSingle)', async () => {
    // maybeSingle on an empty set resolves to data:null, not an error.
    server.use(http.get(EVENTS, () => HttpResponse.json(null)))
    const result = await eventRepository.getEvent('missing')
    expect(result.ok).toBe(true)
    if (result.ok) expect(result.data).toBeNull()
  })
})

describe('eventRepository.createEvent', () => {
  it('sends the owner, event type and editor details to the existing events table', async () => {
    let body: unknown
    server.use(
      http.post(EVENTS, async ({ request }) => {
        body = await request.json()
        return HttpResponse.json(sampleRow)
      }),
    )
    const input = {
      user_id: 'owner-1',
      event_type: 'חתונה',
      event_details: { templateId: 'template-1' },
      status: 'draft' as const,
    }
    const result = await eventRepository.createEvent(input)
    expect(result.ok).toBe(true)
    expect(body).toEqual(input)
  })
})

describe('eventRepository.updateEvent', () => {
  it('PATCHes /rest/v1/events?id=eq.<id> with the patch body and maps the row', async () => {
    let method = ''
    let requestedUrl = ''
    let body: unknown
    server.use(
      http.patch(EVENTS, async ({ request }) => {
        method = request.method
        requestedUrl = request.url
        body = await request.json()
        return HttpResponse.json({ ...sampleRow, status: EventStatus.Archived })
      }),
    )

    const result = await eventRepository.updateEvent('e1', { status: EventStatus.Archived })

    expect(method).toBe('PATCH')
    expect(result.ok).toBe(true)
    if (result.ok) expect(result.data.status).toBe(EventStatus.Archived)

    const url = new URL(requestedUrl)
    expect(url.pathname).toBe('/rest/v1/events')
    expect(url.searchParams.get('id')).toBe('eq.e1')
    expect(body).toEqual({ status: EventStatus.Archived })
  })

  it('maps a non-permission PostgREST error to ApiErrorKind.Unknown and keeps the PG code', async () => {
    server.use(
      http.patch(EVENTS, () =>
        HttpResponse.json({ message: 'something broke', code: '23505' }, { status: 409 }),
      ),
    )
    const result = await eventRepository.updateEvent('e1', { allowed_guests: 10 })
    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.error.kind).toBe(ApiErrorKind.Unknown)
      expect(result.error.code).toBe('23505')
    }
  })
})
