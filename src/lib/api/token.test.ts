import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

/**
 * Token bridge test (node project): the API client's `getAccessToken()` reads
 * the single auth authority's cached session token. This proves the bearer the
 * server validates is driven by the Supabase session — null when signed out, a
 * real token when signed in — WITHOUT the API client becoming async.
 *
 * The Supabase browser client factory is mocked so we can drive the store's
 * session + onAuthStateChange deterministically with no real auth server.
 */

type AuthChangeCallback = (
  event: string,
  session: { user: { id: string; email: string | null }; access_token: string } | null,
) => void

const authMocks = vi.hoisted(() => ({
  getSession: vi.fn(),
  onAuthStateChange: vi.fn(),
  getClient: vi.fn(),
}))

vi.mock('@/lib/supabase/browser', () => ({
  getBrowserSupabaseClient: () => authMocks.getClient(),
}))

let authChangeCallback: AuthChangeCallback | null = null

beforeEach(() => {
  authChangeCallback = null
  authMocks.getSession.mockResolvedValue({ data: { session: null } })
  authMocks.onAuthStateChange.mockImplementation((cb: AuthChangeCallback) => {
    authChangeCallback = cb
    return { data: { subscription: { unsubscribe: vi.fn() } } }
  })
  authMocks.getClient.mockReturnValue({
    auth: {
      getSession: authMocks.getSession,
      onAuthStateChange: authMocks.onAuthStateChange,
      signInWithOtp: vi.fn(),
      signUp: vi.fn(),
      verifyOtp: vi.fn(),
      signOut: vi.fn(),
    },
  })
})

afterEach(() => {
  vi.resetModules()
  vi.clearAllMocks()
})

async function loadWiredStoreAndToken() {
  const store = await import('@/services/auth/auth-store')
  const token = await import('./token')
  // Subscribing initialises the store (restore + onAuthStateChange).
  store.subscribe(() => {})
  await vi.waitFor(() => expect(authMocks.getSession).toHaveBeenCalled())
  await Promise.resolve()
  return { store, token }
}

describe('getAccessToken', () => {
  it('returns null when there is no session', async () => {
    const { store, token } = await loadWiredStoreAndToken()
    await vi.waitFor(() => expect(store.getAuthSnapshot().status).toBe('signedOut'))
    expect(token.getAccessToken()).toBeNull()
  })

  it('returns the Supabase session access token when signed in', async () => {
    const { store, token } = await loadWiredStoreAndToken()
    authChangeCallback?.('SIGNED_IN', {
      user: { id: 'uuid-1', email: 'a@b.com' },
      access_token: 'real-session-token',
    })
    expect(store.getAuthSnapshot().status).toBe('signedIn')
    expect(token.getAccessToken()).toBe('real-session-token')
  })

  it('returns null again after a SIGNED_OUT event', async () => {
    const { store, token } = await loadWiredStoreAndToken()
    authChangeCallback?.('SIGNED_IN', {
      user: { id: 'uuid-1', email: 'a@b.com' },
      access_token: 'real-session-token',
    })
    expect(token.getAccessToken()).toBe('real-session-token')
    authChangeCallback?.('SIGNED_OUT', null)
    expect(store.getAuthSnapshot().status).toBe('signedOut')
    expect(token.getAccessToken()).toBeNull()
  })
})
