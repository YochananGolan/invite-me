import { http, HttpResponse } from 'msw'
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest'

import { server } from '@/test/msw/server'
import { ApiErrorKind } from './api-error'
import { apiGet, apiPost, apiRequest } from './api-client'

// Node Vitest project does not load src/test/setup.ts, so this file owns the
// MSW lifecycle. Keep onUnhandledRequest:'error' — no real network, ever.
beforeAll(() => server.listen({ onUnhandledRequest: 'error' }))
afterEach(() => {
  server.resetHandlers()
  vi.unstubAllEnvs()
  vi.restoreAllMocks()
})
afterAll(() => server.close())

const BASE = 'http://localhost'
const identity = <T>(raw: unknown): T => raw as T

describe('apiRequest — happy path', () => {
  it('returns typed data for a GET', async () => {
    server.use(http.get(`${BASE}/api/ping`, () => HttpResponse.json({ pong: true })))
    const result = await apiGet<{ pong: boolean }>(`${BASE}/api/ping`, { parse: identity })
    expect(result.ok).toBe(true)
    if (result.ok) {
      expect(result.data.pong).toBe(true)
    }
  })

  it('returns typed data for a POST and sends the JSON body', async () => {
    let received: unknown
    server.use(
      http.post(`${BASE}/api/echo`, async ({ request }) => {
        received = await request.json()
        return HttpResponse.json({ ok: true })
      }),
    )
    const result = await apiPost<{ ok: boolean }>(`${BASE}/api/echo`, { a: 1 }, { parse: identity })
    expect(result.ok).toBe(true)
    expect(received).toEqual({ a: 1 })
  })
})

describe('apiRequest — error normalization', () => {
  it('maps a 500 to kind:http with the status', async () => {
    server.use(
      http.get(`${BASE}/api/boom`, () => HttpResponse.json({ error: 'nope' }, { status: 500 })),
    )
    const result = await apiGet(`${BASE}/api/boom`, { parse: identity, retry: 0 })
    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.error.kind).toBe(ApiErrorKind.Http)
      expect(result.error.status).toBe(500)
      expect(result.error.code).toBe('nope')
    }
  })

  it('maps 401 and 403 to kind:auth', async () => {
    server.use(
      http.get(`${BASE}/api/401`, () => HttpResponse.json({}, { status: 401 })),
      http.get(`${BASE}/api/403`, () => HttpResponse.json({}, { status: 403 })),
    )
    const unauthorized = await apiGet(`${BASE}/api/401`, { parse: identity })
    const forbidden = await apiGet(`${BASE}/api/403`, { parse: identity })
    expect(unauthorized.ok).toBe(false)
    expect(forbidden.ok).toBe(false)
    if (!unauthorized.ok) expect(unauthorized.error.kind).toBe(ApiErrorKind.Auth)
    if (!forbidden.ok) expect(forbidden.error.kind).toBe(ApiErrorKind.Auth)
  })

  it('maps a non-JSON 2xx body to kind:contract', async () => {
    server.use(http.get(`${BASE}/api/text`, () => new HttpResponse('not json', { status: 200 })))
    const result = await apiGet(`${BASE}/api/text`, { parse: identity })
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.error.kind).toBe(ApiErrorKind.Contract)
  })

  it('maps a failed shape guard to kind:contract', async () => {
    server.use(http.get(`${BASE}/api/shape`, () => HttpResponse.json({ wrong: true })))
    const result = await apiGet(`${BASE}/api/shape`, {
      parse: () => {
        throw new Error('bad shape')
      },
    })
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.error.kind).toBe(ApiErrorKind.Contract)
  })

  it('maps a timeout (AbortError) to kind:timeout', async () => {
    server.use(
      http.get(`${BASE}/api/slow`, async () => {
        await new Promise((r) => setTimeout(r, 50))
        return HttpResponse.json({ ok: true })
      }),
    )
    const result = await apiGet(`${BASE}/api/slow`, { parse: identity, timeoutMs: 5, retry: 0 })
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.error.kind).toBe(ApiErrorKind.Timeout)
  })
})

describe('apiRequest — retry policy', () => {
  it('retries a GET that times out', async () => {
    let count = 0
    server.use(
      http.get(`${BASE}/api/retry-get`, async () => {
        count += 1
        if (count === 1) {
          await new Promise((r) => setTimeout(r, 50))
        }
        return HttpResponse.json({ ok: true })
      }),
    )
    const result = await apiGet(`${BASE}/api/retry-get`, { parse: identity, timeoutMs: 10 })
    expect(result.ok).toBe(true)
    expect(count).toBe(2) // one timed-out attempt + one retry
  })

  it('does NOT auto-retry a POST mutation after a timeout (no idempotency key)', async () => {
    let count = 0
    server.use(
      http.post(`${BASE}/api/retry-post`, async () => {
        count += 1
        await new Promise((r) => setTimeout(r, 50))
        return HttpResponse.json({ ok: true })
      }),
    )
    const result = await apiPost(
      `${BASE}/api/retry-post`,
      { x: 1 },
      { parse: identity, timeoutMs: 10 },
    )
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.error.kind).toBe(ApiErrorKind.Timeout)
    expect(count).toBe(1) // mutation fired exactly once — never re-fired
  })

  it('allows a POST to retry only when an idempotency key opts in', async () => {
    let count = 0
    server.use(
      http.post(`${BASE}/api/idem`, async ({ request }) => {
        count += 1
        expect(request.headers.get('Idempotency-Key')).toBe('key-123')
        if (count === 1) {
          await new Promise((r) => setTimeout(r, 50))
        }
        return HttpResponse.json({ ok: true })
      }),
    )
    const result = await apiRequest({
      path: `${BASE}/api/idem`,
      method: 'POST',
      body: { x: 1 },
      idempotencyKey: 'key-123',
      retry: 1,
      timeoutMs: 10,
      parse: identity,
    })
    expect(result.ok).toBe(true)
    expect(count).toBe(2)
  })
})

describe('apiRequest — bearer attachment', () => {
  // Node fetch needs an absolute URL, so these tests configure the backend
  // base URL to a concrete trusted origin. That exercises the exact trust
  // rule: a token attaches to the configured backend origin, never elsewhere.
  it('attaches the bearer when the target is the trusted backend origin', async () => {
    vi.stubEnv('NEXT_PUBLIC_API_BASE_URL', 'http://backend.local')
    vi.resetModules()
    const token = await import('./token')
    vi.spyOn(token, 'getAccessToken').mockReturnValue('secret-token')
    const client = await import('./api-client')

    let authHeader: string | null = null
    server.use(
      http.post('http://backend.local/api/with-bearer', ({ request }) => {
        authHeader = request.headers.get('Authorization')
        return HttpResponse.json({ ok: true })
      }),
    )
    const result = await client.apiPost('/api/with-bearer', {}, { parse: identity })
    expect(result.ok).toBe(true)
    expect(authHeader).toBe('Bearer secret-token')
  })

  it('does NOT attach the bearer to a different origin', async () => {
    vi.stubEnv('NEXT_PUBLIC_API_BASE_URL', 'http://backend.local')
    vi.resetModules()
    const token = await import('./token')
    vi.spyOn(token, 'getAccessToken').mockReturnValue('secret-token')
    const client = await import('./api-client')

    let authHeader: string | null = 'untouched'
    server.use(
      http.post('https://provider.example.com/api/x', ({ request }) => {
        authHeader = request.headers.get('Authorization')
        return HttpResponse.json({ ok: true })
      }),
    )
    const result = await client.apiPost(
      'https://provider.example.com/api/x',
      {},
      { parse: identity },
    )
    expect(result.ok).toBe(true)
    expect(authHeader).toBeNull()
  })
})
