import { afterEach, describe, expect, it, vi } from 'vitest'

import { resolveGuard } from './resolve-guard'
import {
  getServerAuthState,
  resolveAuthFromCookies,
  type ReadonlyCookieStore,
} from './server-auth-state'

/**
 * The server session seam. Boundary is mocked — NO real auth server. We feed a
 * fake cookie store directly (`resolveAuthFromCookies`) and mock `next/headers`
 * `cookies()` for the async entry point. "Authenticated" means a non-empty
 * Supabase auth cookie (`sb-<ref>-auth-token`) is present.
 */

/** Build a minimal fake cookie store from a name→value map. */
function fakeStore(cookies: Record<string, string>): ReadonlyCookieStore {
  const entries = Object.entries(cookies).map(([name, value]) => ({ name, value }))
  return {
    get: (name) => {
      const found = entries.find((entry) => entry.name === name)
      return found ? { value: found.value } : undefined
    },
    getAll: () => entries,
  }
}

vi.mock('next/headers', () => ({
  cookies: vi.fn(),
}))

describe('resolveAuthFromCookies', () => {
  it('is UNAUTHENTICATED when no cookies are present', () => {
    expect(resolveAuthFromCookies(fakeStore({}))).toEqual({ isAuthenticated: false })
  })

  it('is UNAUTHENTICATED when only non-auth cookies are present', () => {
    const store = fakeStore({ 'sb-auth': 'x', theme: 'dark', 'other-token': 'y' })
    // `sb-auth` is the legacy localStorage KEY, not a `-auth-token` cookie.
    expect(resolveAuthFromCookies(store)).toEqual({ isAuthenticated: false })
  })

  it('is UNAUTHENTICATED when the Supabase auth cookie is present but empty', () => {
    const store = fakeStore({ 'sb-abcdef-auth-token': '' })
    expect(resolveAuthFromCookies(store)).toEqual({ isAuthenticated: false })
  })

  it('is AUTHENTICATED when a non-empty Supabase auth cookie is present', () => {
    const store = fakeStore({ 'sb-abcdef-auth-token': 'base64-session-value' })
    expect(resolveAuthFromCookies(store)).toEqual({ isAuthenticated: true })
  })

  it('is AUTHENTICATED when a chunked Supabase auth cookie is present', () => {
    const store = fakeStore({ 'sb-abcdef-auth-token.0': 'chunk-0' })
    expect(resolveAuthFromCookies(store)).toEqual({ isAuthenticated: true })
  })
})

describe('getServerAuthState', () => {
  afterEach(() => {
    vi.clearAllMocks()
  })

  it('resolves UNAUTHENTICATED from an empty request cookie store', async () => {
    const { cookies } = await import('next/headers')
    vi.mocked(cookies).mockResolvedValue(
      fakeStore({}) as unknown as Awaited<ReturnType<typeof cookies>>,
    )

    await expect(getServerAuthState()).resolves.toEqual({ isAuthenticated: false })
  })

  it('resolves AUTHENTICATED when the request carries a Supabase auth cookie', async () => {
    const { cookies } = await import('next/headers')
    vi.mocked(cookies).mockResolvedValue(
      fakeStore({ 'sb-abcdef-auth-token': 'session' }) as unknown as Awaited<
        ReturnType<typeof cookies>
      >,
    )

    await expect(getServerAuthState()).resolves.toEqual({ isAuthenticated: true })
  })
})

/**
 * End-to-end cookie → guard-decision linkage (the M1-06 ↔ M1-08 seam this task
 * closes). Proves the SAME `sb-<ref>-auth-token` cookie `@supabase/ssr`'s
 * browser client now writes is what flips the server guard from redirect to
 * allow on a protected route. The boundary is mocked (a fake `next/headers`
 * cookie store) — NO real auth server; a live magic-link round-trip stays a
 * MANUAL owner step (see verification notes).
 */
describe('cookie session → server guard decision (M1-06 ↔ M1-08 seam)', () => {
  afterEach(() => {
    vi.clearAllMocks()
  })

  it('ALLOWS a protected route WHEN a valid Supabase session cookie is present', async () => {
    const { cookies } = await import('next/headers')
    vi.mocked(cookies).mockResolvedValue(
      fakeStore({ 'sb-abcdef-auth-token': 'base64-session-value' }) as unknown as Awaited<
        ReturnType<typeof cookies>
      >,
    )

    const { isAuthenticated } = await getServerAuthState()
    expect(isAuthenticated).toBe(true)
    // The guard the (protected)/layout.tsx consumes resolves to `allow`.
    expect(resolveGuard('/dashboard', isAuthenticated)).toEqual({ action: 'allow' })
  })

  it('REDIRECTS a protected route to `/` WHEN no session cookie is present', async () => {
    const { cookies } = await import('next/headers')
    vi.mocked(cookies).mockResolvedValue(
      fakeStore({}) as unknown as Awaited<ReturnType<typeof cookies>>,
    )

    const { isAuthenticated } = await getServerAuthState()
    expect(isAuthenticated).toBe(false)
    expect(resolveGuard('/dashboard', isAuthenticated)).toEqual({ action: 'redirect', to: '/' })
  })
})
