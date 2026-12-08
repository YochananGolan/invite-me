import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

/**
 * OAuth callback Route Handler (`GET /auth/callback`).
 *
 * A Route Handler is a plain async function (NOT an async Server Component), so
 * jsdom runs it fine once we mock the module boundaries: `next/headers`
 * `cookies()` (the writable cookie jar) and `@supabase/ssr` `createServerClient`
 * (so we control `exchangeCodeForSession`). This mirrors the browser-client
 * mocking style in `auth-store.test.ts`. We assert on the redirect status and
 * `location` header only — no real Supabase or network I/O happens.
 */

const mocks = vi.hoisted(() => ({
  exchangeCodeForSession: vi.fn(),
  cookieStore: {
    getAll: vi.fn(() => [] as { name: string; value: string }[]),
    set: vi.fn(),
  },
}))

vi.mock('next/headers', () => ({
  cookies: vi.fn(async () => mocks.cookieStore),
}))

vi.mock('@supabase/ssr', () => ({
  createServerClient: vi.fn(() => ({
    auth: { exchangeCodeForSession: mocks.exchangeCodeForSession },
  })),
}))

import { GET } from './route'

const ORIGIN = 'https://app.example.com'

function makeRequest(query: string): Request {
  return new Request(`${ORIGIN}/auth/callback${query}`)
}

/** Resolve the pathname (+ search) of a redirect Location, same-origin. */
function locationPath(response: Response): string {
  const location = response.headers.get('location')
  expect(location).not.toBeNull()
  const url = new URL(location as string)
  expect(url.origin).toBe(ORIGIN)
  return url.pathname + url.search
}

beforeEach(() => {
  process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://project-ref.supabase.co'
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'anon-key'
  mocks.exchangeCodeForSession.mockResolvedValue({ error: null })
})

afterEach(() => {
  vi.clearAllMocks()
})

describe('GET /auth/callback', () => {
  it('exchanges a valid code and redirects to the default /dashboard', async () => {
    const response = await GET(makeRequest('?code=auth-code-123'))

    expect(mocks.exchangeCodeForSession).toHaveBeenCalledWith('auth-code-123')
    expect([307, 308]).toContain(response.status)
    expect(locationPath(response)).toBe('/dashboard')
  })

  it('redirects to a safe same-origin next path', async () => {
    const response = await GET(makeRequest('?code=auth-code-123&next=/guests'))

    expect(mocks.exchangeCodeForSession).toHaveBeenCalledWith('auth-code-123')
    expect(locationPath(response)).toBe('/guests')
  })

  it('rejects a protocol-relative next (//evil.com) and falls back to /dashboard', async () => {
    const response = await GET(makeRequest('?code=auth-code-123&next=//evil.com'))

    expect(locationPath(response)).toBe('/dashboard')
  })

  it('rejects an absolute-URL next and falls back to /dashboard', async () => {
    const response = await GET(makeRequest('?code=auth-code-123&next=https://evil.com/steal'))

    expect(locationPath(response)).toBe('/dashboard')
  })

  it('redirects to /?authError=1 when the code exchange fails', async () => {
    mocks.exchangeCodeForSession.mockResolvedValue({ error: { message: 'bad code' } })

    const response = await GET(makeRequest('?code=auth-code-123'))

    expect(locationPath(response)).toBe('/?authError=1')
  })

  it('redirects to /?authError=1 when no code and no provider error is present', async () => {
    const response = await GET(makeRequest(''))

    expect(mocks.exchangeCodeForSession).not.toHaveBeenCalled()
    expect(locationPath(response)).toBe('/?authError=1')
  })

  it('redirects HOME QUIETLY (no authError) when the user cancels (error=access_denied)', async () => {
    const response = await GET(makeRequest('?error=access_denied'))

    expect(mocks.exchangeCodeForSession).not.toHaveBeenCalled()
    // A deliberate cancel is not a failure — plain `/`, no toast flag.
    expect(locationPath(response)).toBe('/')
  })

  it('redirects to /?authError=1 for a non-cancel provider error', async () => {
    const response = await GET(makeRequest('?error=server_error'))

    expect(mocks.exchangeCodeForSession).not.toHaveBeenCalled()
    expect(locationPath(response)).toBe('/?authError=1')
  })

  it('redirects to /?authError=1 when Supabase env is missing', async () => {
    delete process.env.NEXT_PUBLIC_SUPABASE_URL

    const response = await GET(makeRequest('?code=auth-code-123'))

    expect(locationPath(response)).toBe('/?authError=1')
  })
})
