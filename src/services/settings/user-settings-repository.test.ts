import { http, HttpResponse } from 'msw'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

import { server } from '@/test/msw/server'
import { ApiErrorKind } from '@/lib/api'
import type { userSettingsRepository as UserSettingsRepositoryType } from './user-settings-repository'

/**
 * MSW-mocked tests for the DIRECT-browser user_settings repository. Asserted at
 * the PostgREST HTTP boundary; no live DB. See event-repository.test.ts for the
 * module-reset rationale (browser.ts memoizes its client).
 */

const BASE = 'https://db.test'
const SETTINGS = `${BASE}/rest/v1/user_settings`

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

let userSettingsRepository: typeof UserSettingsRepositoryType
beforeEach(async () => {
  vi.resetModules()
  ;({ userSettingsRepository } = await import('./user-settings-repository'))
})

const sampleSettings = {
  user_id: 'owner@example.com',
  plan_code: 'premium',
  addon_balance: 2,
  active_event_id: 'e1',
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-05T00:00:00Z',
  event_wizard_started: true,
}

const SETTINGS_COLUMNS = [
  'user_id',
  'plan_code',
  'addon_balance',
  'active_event_id',
  'created_at',
  'updated_at',
  'event_wizard_started',
]

describe('userSettingsRepository.getMySettings', () => {
  it('filters by user_id=eq.<id>, requests the explicit column list, and maps the row', async () => {
    let requestedUrl = ''
    server.use(
      http.get(SETTINGS, ({ request }) => {
        requestedUrl = request.url
        return HttpResponse.json(sampleSettings)
      }),
    )

    const result = await userSettingsRepository.getMySettings('owner@example.com')

    expect(result.ok).toBe(true)
    if (result.ok) expect(result.data).toEqual(sampleSettings)

    const url = new URL(requestedUrl)
    expect(url.pathname).toBe('/rest/v1/user_settings')
    expect(url.searchParams.get('user_id')).toBe('eq.owner@example.com')
    expect((url.searchParams.get('select') ?? '').split(',')).toEqual(SETTINGS_COLUMNS)
  })

  it('returns null when the settings row does not exist yet (maybeSingle)', async () => {
    server.use(http.get(SETTINGS, () => HttpResponse.json(null)))
    const result = await userSettingsRepository.getMySettings('new@example.com')
    expect(result.ok).toBe(true)
    if (result.ok) expect(result.data).toBeNull()
  })

  it('maps a 403 permission response to ApiErrorKind.Auth', async () => {
    server.use(
      http.get(SETTINGS, () =>
        HttpResponse.json({ message: 'permission denied', code: '42501' }, { status: 403 }),
      ),
    )
    const result = await userSettingsRepository.getMySettings('owner@example.com')
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.error.kind).toBe(ApiErrorKind.Auth)
  })
})

describe('userSettingsRepository.upsertMySettings', () => {
  it('POSTs an on-conflict=user_id upsert with resolution=merge-duplicates and maps the row', async () => {
    let method = ''
    let requestedUrl = ''
    let prefer: string | null = null
    let body: unknown
    server.use(
      http.post(SETTINGS, async ({ request }) => {
        method = request.method
        requestedUrl = request.url
        prefer = request.headers.get('prefer')
        body = await request.json()
        return HttpResponse.json(sampleSettings)
      }),
    )

    const result = await userSettingsRepository.upsertMySettings({
      user_id: 'owner@example.com',
      plan_code: 'premium',
      event_wizard_started: true,
    })

    expect(method).toBe('POST')
    expect(result.ok).toBe(true)
    if (result.ok) expect(result.data.user_id).toBe('owner@example.com')

    const url = new URL(requestedUrl)
    expect(url.pathname).toBe('/rest/v1/user_settings')
    expect(url.searchParams.get('on_conflict')).toBe('user_id')
    expect(prefer).toContain('resolution=merge-duplicates')
    expect(body).toEqual({
      user_id: 'owner@example.com',
      plan_code: 'premium',
      event_wizard_started: true,
    })
  })

  it('maps a non-permission PostgREST error to ApiErrorKind.Unknown with the code', async () => {
    server.use(
      http.post(SETTINGS, () =>
        HttpResponse.json({ message: 'bad', code: '22P02' }, { status: 400 }),
      ),
    )
    const result = await userSettingsRepository.upsertMySettings({ user_id: 'owner@example.com' })
    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.error.kind).toBe(ApiErrorKind.Unknown)
      expect(result.error.code).toBe('22P02')
    }
  })
})
