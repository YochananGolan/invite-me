import { http, HttpResponse } from 'msw'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { server } from '@/test/msw/server'
import { he } from '@/i18n/he'

/**
 * Single auth authority tests (M1-06).
 *
 * Runs in the jsdom (component) Vitest project, so `src/test/setup.ts` owns the
 * MSW server lifecycle (listen/reset/close) — this file only registers handlers
 * via `server.use()`.
 *
 * The browser Supabase client factory is mocked with `vi.mock` so we control
 * `getSession` / `onAuthStateChange` / `signInWithOtp` / `verifyOtp` / `signOut`.
 * The `/api/auth/*` HTTP boundary is mocked with MSW — no real auth server is
 * ever contacted. State is a module singleton, so each test re-imports the
 * store with `vi.resetModules()` to get a fresh authority.
 */

// --- Controllable mock of the browser Supabase client ----------------------

type AuthChangeCallback = (
  event: string,
  session: { user: { id: string; email: string | null }; access_token: string } | null,
) => void

interface MockSession {
  user: { id: string; email: string | null }
  access_token: string
}

const authMocks = vi.hoisted(() => ({
  getSession: vi.fn(),
  onAuthStateChange: vi.fn(),
  signInWithOtp: vi.fn(),
  signUp: vi.fn(),
  verifyOtp: vi.fn(),
  updateUser: vi.fn(),
  signOut: vi.fn(),
  signInWithOAuth: vi.fn(),
  getClient: vi.fn(),
}))

vi.mock('@/lib/supabase/browser', () => ({
  getBrowserSupabaseClient: () => authMocks.getClient(),
}))

const BASE = 'http://backend.local'

function makeSession(id = 'user-uuid-1', email: string | null = 'a@b.com'): MockSession {
  return { user: { id, email }, access_token: `token-for-${id}` }
}

/** Capture the registered onAuthStateChange callback so a test can fire events. */
let authChangeCallback: AuthChangeCallback | null = null

beforeEach(() => {
  process.env.NEXT_PUBLIC_API_BASE_URL = BASE

  authChangeCallback = null
  authMocks.getSession.mockResolvedValue({ data: { session: null } })
  authMocks.onAuthStateChange.mockImplementation((cb: AuthChangeCallback) => {
    authChangeCallback = cb
    return { data: { subscription: { unsubscribe: vi.fn() } } }
  })
  authMocks.signInWithOtp.mockResolvedValue({ error: null })
  authMocks.signUp.mockResolvedValue({ error: null })
  authMocks.verifyOtp.mockResolvedValue({ error: null })
  authMocks.updateUser.mockResolvedValue({ error: null })
  authMocks.signOut.mockResolvedValue({ error: null })
  authMocks.signInWithOAuth.mockResolvedValue({
    data: { provider: 'google', url: 'https://accounts.google.com/o/oauth2/auth' },
    error: null,
  })
  authMocks.getClient.mockReturnValue({
    auth: {
      getSession: authMocks.getSession,
      onAuthStateChange: authMocks.onAuthStateChange,
      signInWithOtp: authMocks.signInWithOtp,
      signUp: authMocks.signUp,
      verifyOtp: authMocks.verifyOtp,
      updateUser: authMocks.updateUser,
      signOut: authMocks.signOut,
      signInWithOAuth: authMocks.signInWithOAuth,
    },
  })
  window.localStorage.clear()
})

afterEach(() => {
  // MSW listen/reset/close is owned by src/test/setup.ts (component project).
  vi.resetModules()
  vi.clearAllMocks()
  delete process.env.NEXT_PUBLIC_API_BASE_URL
})

/** Fresh store module + initialise it by subscribing, then await getSession. */
async function loadStore() {
  const store = await import('./auth-store')
  const unsubscribe = store.subscribe(() => {})
  // Let the async getSession().then(...) settle.
  await vi.waitFor(() => {
    expect(authMocks.getSession).toHaveBeenCalled()
  })
  await Promise.resolve()
  await Promise.resolve()
  return { store, unsubscribe }
}

describe('session restore', () => {
  it('initialises then resolves to signedIn when getSession returns a session', async () => {
    const session = makeSession()
    authMocks.getSession.mockResolvedValue({ data: { session } })
    const { store } = await loadStore()

    await vi.waitFor(() => {
      expect(store.getAuthSnapshot().status).toBe('signedIn')
    })
    const snapshot = store.getAuthSnapshot()
    // Identity comes from the Supabase session user (UUID), NOT localStorage.
    expect(snapshot.user).toEqual({ id: 'user-uuid-1', email: 'a@b.com' })
    expect(store.getCurrentAccessToken()).toBe('token-for-user-uuid-1')
  })

  it('resolves to signedOut when there is no session', async () => {
    const { store } = await loadStore()
    await vi.waitFor(() => {
      expect(store.getAuthSnapshot().status).toBe('signedOut')
    })
    expect(store.getAuthSnapshot().user).toBeNull()
    expect(store.getCurrentAccessToken()).toBeNull()
  })

  it('does NOT read identity from legacy localStorage keys', async () => {
    window.localStorage.setItem('user_id', 'legacy-id')
    window.localStorage.setItem('user_email', 'legacy@evil.com')
    const { store } = await loadStore()
    await vi.waitFor(() => {
      expect(store.getAuthSnapshot().status).toBe('signedOut')
    })
    // Legacy values must never become identity.
    expect(store.getAuthSnapshot().user).toBeNull()
  })
})

describe('signInWithEmail', () => {
  it('sends a REAL magic-link email for a registered user (owner decision D1a)', async () => {
    server.use(
      http.post(`${BASE}/api/auth/login`, () =>
        HttpResponse.json({
          success: true,
          exists: true,
          user: { id: 'user-uuid-1', email: 'a@b.com' },
        }),
      ),
    )
    const { store } = await loadStore()
    await vi.waitFor(() => expect(store.getAuthSnapshot().status).toBe('signedOut'))

    const result = await store.signInWithEmail('A@B.com')
    expect(result.ok).toBe(true)

    // A magic-link email was requested via signInWithOtp — NOT the retired
    // admin tokenHash/verifyOtp no-email path.
    expect(authMocks.signInWithOtp).toHaveBeenCalledTimes(1)
    const otpArg = authMocks.signInWithOtp.mock.calls[0]?.[0] as {
      email: string
      options: { shouldCreateUser: boolean; emailRedirectTo: string }
    }
    expect(otpArg.email).toBe('a@b.com')
    // Sign-in must never silently create a user (the register path owns that).
    expect(otpArg.options.shouldCreateUser).toBe(false)
    expect(otpArg.options.emailRedirectTo).toContain('/verify-email')
    expect(authMocks.verifyOtp).not.toHaveBeenCalled()

    // No session yet (the user must click the emailed link); settles signedOut.
    expect(store.getAuthSnapshot().status).toBe('signedOut')
    // No localStorage identity was written by the sign-in path.
    expect(window.localStorage.getItem('user_id')).toBeNull()
    expect(window.localStorage.getItem('user_email')).toBeNull()
  })

  it('returns a typed not_registered result (no error state) for an unknown email', async () => {
    server.use(
      http.post(`${BASE}/api/auth/login`, () =>
        HttpResponse.json({
          success: false,
          exists: false,
          code: 'user_not_found',
          message: 'האימייל לא רשום במערכת. ניתן להירשם כעת.',
        }),
      ),
    )
    const { store } = await loadStore()
    const result = await store.signInWithEmail('Nobody@B.com')
    expect(result.ok).toBe(false)
    // The UI branches on this discriminator to show the "האימייל לא קיים" modal.
    if (!result.ok) {
      expect(result.reason).toBe('not_registered')
      if (result.reason === 'not_registered') expect(result.email).toBe('nobody@b.com')
    }
    // Not an error state — no magic link is sent, no error banner lingers.
    expect(store.getAuthSnapshot().status).toBe('signedOut')
    expect(authMocks.signInWithOtp).not.toHaveBeenCalled()
  })

  it('surfaces an empty-email error without calling the server', async () => {
    const { store } = await loadStore()
    const result = await store.signInWithEmail('   ')
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.reason).toBe('error')
    expect(store.getAuthSnapshot().status).toBe('error')
  })
})

describe('signInWithGoogle', () => {
  it('starts the OAuth flow with provider google + the /auth/callback redirect', async () => {
    const { store } = await loadStore()
    await vi.waitFor(() => expect(store.getAuthSnapshot().status).toBe('signedOut'))

    const result = await store.signInWithGoogle()

    expect(result.ok).toBe(true)
    expect(authMocks.signInWithOAuth).toHaveBeenCalledTimes(1)
    const arg = authMocks.signInWithOAuth.mock.calls[0]?.[0] as {
      provider: string
      options: { redirectTo: string }
    }
    expect(arg.provider).toBe('google')
    expect(arg.options.redirectTo).toContain('/auth/callback')
    expect(new URL(arg.options.redirectTo).searchParams.get('next')).toBe('/dashboard')
    // State moved to authenticating before the browser redirects to Google.
    expect(store.getAuthSnapshot().status).toBe('authenticating')
  })

  it('returns to the guest creation step after Google sign-in from the editor', async () => {
    const { store } = await loadStore()
    await store.signInWithGoogle('/create/guests')
    const arg = authMocks.signInWithOAuth.mock.calls[0]?.[0] as {
      options: { redirectTo: string }
    }
    expect(new URL(arg.options.redirectTo).searchParams.get('next')).toBe('/create/guests')
  })

  it('maps an OAuth error to a safe error state', async () => {
    authMocks.signInWithOAuth.mockResolvedValue({ data: {}, error: { message: 'oauth off' } })
    const { store } = await loadStore()

    const result = await store.signInWithGoogle()

    expect(result.ok).toBe(false)
    expect(store.getAuthSnapshot().status).toBe('error')
    // A plain `{ message }` object is not an `Error`, so `safeMessage` falls
    // back to the localized Google-error string — never a token or raw object.
    if (!result.ok) {
      expect(result.message).toBe(he.auth.screens.googleError)
    }
    expect(store.getAuthSnapshot().error).not.toContain('token')
  })

  it('maps a thrown error to a safe error state', async () => {
    authMocks.signInWithOAuth.mockRejectedValue(new Error('network down'))
    const { store } = await loadStore()

    const result = await store.signInWithGoogle()

    expect(result.ok).toBe(false)
    expect(store.getAuthSnapshot().status).toBe('error')
  })
})

describe('signInWithFacebook', () => {
  it('starts the OAuth flow with provider facebook + the /auth/callback redirect', async () => {
    const { store } = await loadStore()
    await vi.waitFor(() => expect(store.getAuthSnapshot().status).toBe('signedOut'))

    const result = await store.signInWithFacebook()

    expect(result.ok).toBe(true)
    expect(authMocks.signInWithOAuth).toHaveBeenCalledTimes(1)
    const arg = authMocks.signInWithOAuth.mock.calls[0]?.[0] as {
      provider: string
      options: { redirectTo: string }
    }
    expect(arg.provider).toBe('facebook')
    expect(arg.options.redirectTo).toContain('/auth/callback')
    expect(arg.options.redirectTo).toContain('next=/dashboard')
    // State moved to authenticating before the browser redirects to Facebook.
    expect(store.getAuthSnapshot().status).toBe('authenticating')
  })

  it('maps an OAuth error to a safe error state', async () => {
    authMocks.signInWithOAuth.mockResolvedValue({ data: {}, error: { message: 'oauth off' } })
    const { store } = await loadStore()

    const result = await store.signInWithFacebook()

    expect(result.ok).toBe(false)
    expect(store.getAuthSnapshot().status).toBe('error')
    // A plain `{ message }` object is not an `Error`, so `safeMessage` falls
    // back to the localized Facebook-error string — never a token or raw object.
    if (!result.ok) {
      expect(result.message).toBe(he.auth.screens.facebookError)
    }
    expect(store.getAuthSnapshot().error).not.toContain('token')
  })

  it('maps a thrown error to a safe error state', async () => {
    authMocks.signInWithOAuth.mockRejectedValue(new Error('network down'))
    const { store } = await loadStore()

    const result = await store.signInWithFacebook()

    expect(result.ok).toBe(false)
    expect(store.getAuthSnapshot().status).toBe('error')
  })
})

describe('signUpWithEmail', () => {
  it('checks the email then calls signInWithOtp with legacy metadata + verify-email redirect', async () => {
    server.use(
      http.post(`${BASE}/api/auth/check-email`, () => HttpResponse.json({ exists: false })),
    )
    const { store } = await loadStore()
    const result = await store.signUpWithEmail({
      email: 'New@B.com',
      fullName: 'דנה כהן',
      phone: '050',
    })
    expect(result.ok).toBe(true)
    expect(authMocks.signInWithOtp).toHaveBeenCalledTimes(1)
    const otpArg = authMocks.signInWithOtp.mock.calls[0]?.[0] as {
      email: string
      options: { data: Record<string, string>; emailRedirectTo: string; shouldCreateUser: boolean }
    }
    expect(otpArg.email).toBe('new@b.com')
    expect(otpArg.options.data).toMatchObject({
      full_name: 'דנה כהן',
      first_name: 'דנה',
      last_name: 'כהן',
      phone: '050',
    })
    expect(otpArg.options.emailRedirectTo).toContain('/verify-email?type=signup')
    expect(otpArg.options.shouldCreateUser).toBe(true)
    // A verification email was sent; no active session yet.
    expect(store.getAuthSnapshot().status).toBe('signedOut')
  })

  it('falls back to signUp when signInWithOtp errors', async () => {
    server.use(
      http.post(`${BASE}/api/auth/check-email`, () => HttpResponse.json({ exists: false })),
    )
    authMocks.signInWithOtp.mockResolvedValue({ error: { message: 'otp disabled' } })
    const { store } = await loadStore()
    const result = await store.signUpWithEmail({ email: 'new@b.com', fullName: 'A B' })
    expect(result.ok).toBe(true)
    expect(authMocks.signUp).toHaveBeenCalledTimes(1)
    const signUpArg = authMocks.signUp.mock.calls[0]?.[0] as { password: string }
    expect(typeof signUpArg.password).toBe('string')
    expect(signUpArg.password.length).toBeGreaterThan(0)
  })

  it('blocks sign-up when the email already exists', async () => {
    server.use(
      http.post(`${BASE}/api/auth/check-email`, () =>
        HttpResponse.json({ exists: true, user: { id: 'u', email: 'new@b.com' } }),
      ),
    )
    const { store } = await loadStore()
    const result = await store.signUpWithEmail({ email: 'new@b.com', fullName: 'A B' })
    expect(result.ok).toBe(false)
    expect(authMocks.signInWithOtp).not.toHaveBeenCalled()
    expect(store.getAuthSnapshot().status).toBe('error')
  })
})

describe('requestPasswordReset', () => {
  it('delegates to the reset-password endpoint', async () => {
    let received: unknown
    server.use(
      http.post(`${BASE}/api/auth/reset-password`, async ({ request }) => {
        received = await request.json()
        return HttpResponse.json({ data: {} })
      }),
    )
    const { store } = await loadStore()
    const result = await store.requestPasswordReset('A@B.com')
    expect(result.ok).toBe(true)
    expect(received).toMatchObject({ email: 'a@b.com' })
  })
})

describe('signOut', () => {
  it('signs out, clears the cached token and stale legacy keys, settles signedOut', async () => {
    const session = makeSession()
    authMocks.getSession.mockResolvedValue({ data: { session } })
    const { store } = await loadStore()
    await vi.waitFor(() => expect(store.getAuthSnapshot().status).toBe('signedIn'))

    // Simulate stale legacy identity + wizard keys lingering on the origin.
    window.localStorage.setItem('user_id', 'legacy-id')
    window.localStorage.setItem('user_email', 'legacy@b.com')
    window.localStorage.setItem('draftEvent', '{}')

    const result = await store.signOut()
    expect(result.ok).toBe(true)
    expect(authMocks.signOut).toHaveBeenCalledTimes(1)
    expect(store.getAuthSnapshot().status).toBe('signedOut')
    expect(store.getCurrentAccessToken()).toBeNull()
    expect(window.localStorage.getItem('user_id')).toBeNull()
    expect(window.localStorage.getItem('user_email')).toBeNull()
    expect(window.localStorage.getItem('draftEvent')).toBeNull()
  })
})

describe('signInWithEmail — more failure paths', () => {
  it('maps a transport failure (ApiError) to a safe error state', async () => {
    server.use(
      http.post(`${BASE}/api/auth/login`, () => HttpResponse.json({ nope: 1 }, { status: 500 })),
    )
    const { store } = await loadStore()
    const result = await store.signInWithEmail('a@b.com')
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.reason).toBe('error')
    expect(store.getAuthSnapshot().status).toBe('error')
  })

  it('surfaces a signInWithOtp (magic-link send) error as a safe error state', async () => {
    server.use(
      http.post(`${BASE}/api/auth/login`, () =>
        HttpResponse.json({
          success: true,
          exists: true,
          user: { id: 'u', email: 'a@b.com' },
        }),
      ),
    )
    authMocks.signInWithOtp.mockResolvedValue({ error: { message: 'send failed' } })
    const { store } = await loadStore()
    const result = await store.signInWithEmail('a@b.com')
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.reason).toBe('error')
    expect(store.getAuthSnapshot().status).toBe('error')
  })
})

describe('signUpWithEmail — more paths', () => {
  it('continues when the check-email call is skipped (missing server config)', async () => {
    server.use(
      http.post(`${BASE}/api/auth/check-email`, () =>
        HttpResponse.json({ exists: false, skipped: true }),
      ),
    )
    const { store } = await loadStore()
    const result = await store.signUpWithEmail({ email: 'new@b.com', fullName: 'A' })
    expect(result.ok).toBe(true)
    expect(authMocks.signInWithOtp).toHaveBeenCalledTimes(1)
  })

  it('rejects an empty email without calling the server', async () => {
    const { store } = await loadStore()
    const result = await store.signUpWithEmail({ email: '  ', fullName: 'A' })
    expect(result.ok).toBe(false)
    expect(authMocks.signInWithOtp).not.toHaveBeenCalled()
    expect(store.getAuthSnapshot().status).toBe('error')
  })

  it('surfaces an error when both OTP and the signUp fallback fail', async () => {
    server.use(
      http.post(`${BASE}/api/auth/check-email`, () => HttpResponse.json({ exists: false })),
    )
    authMocks.signInWithOtp.mockResolvedValue({ error: { message: 'otp off' } })
    authMocks.signUp.mockResolvedValue({ error: { message: 'signup off' } })
    const { store } = await loadStore()
    const result = await store.signUpWithEmail({ email: 'new@b.com', fullName: 'A' })
    expect(result.ok).toBe(false)
    expect(store.getAuthSnapshot().status).toBe('error')
  })
})

describe('requestPasswordReset — failure', () => {
  it('returns a safe failure when the endpoint errors', async () => {
    server.use(
      http.post(`${BASE}/api/auth/reset-password`, () =>
        HttpResponse.json({ error: 'nope' }, { status: 400 }),
      ),
    )
    const { store } = await loadStore()
    const result = await store.requestPasswordReset('a@b.com')
    expect(result.ok).toBe(false)
  })

  it('rejects an empty email', async () => {
    const { store } = await loadStore()
    const result = await store.requestPasswordReset('   ')
    expect(result.ok).toBe(false)
  })
})

describe('signOut — failure', () => {
  it('surfaces a Supabase signOut error without clearing state', async () => {
    authMocks.signOut.mockResolvedValue({ error: { message: 'network' } })
    const { store } = await loadStore()
    const result = await store.signOut()
    expect(result.ok).toBe(false)
    expect(store.getAuthSnapshot().status).toBe('error')
  })
})

describe('misconfigured client', () => {
  it('settles on error when the browser client factory throws', async () => {
    authMocks.getClient.mockImplementation(() => {
      throw new Error('Supabase browser client misconfigured')
    })
    const store = await import('./auth-store')
    store.subscribe(() => {})
    await vi.waitFor(() => {
      expect(store.getAuthSnapshot().status).toBe('error')
    })
    expect(store.getCurrentAccessToken()).toBeNull()
  })
})

describe('refresh / restore', () => {
  it('keeps signedIn on TOKEN_REFRESHED and never flashes signedOut', async () => {
    const session = makeSession()
    authMocks.getSession.mockResolvedValue({ data: { session } })
    const { store } = await loadStore()
    await vi.waitFor(() => expect(store.getAuthSnapshot().status).toBe('signedIn'))

    const statuses: string[] = []
    store.subscribe(() => statuses.push(store.getAuthSnapshot().status))

    const refreshed = { ...makeSession(), access_token: 'token-refreshed' }
    authChangeCallback?.('TOKEN_REFRESHED', refreshed)

    expect(store.getAuthSnapshot().status).toBe('signedIn')
    expect(store.getCurrentAccessToken()).toBe('token-refreshed')
    // No signedOut flash during the refresh.
    expect(statuses).not.toContain('signedOut')
  })
})

describe('phone OTP (M1-07)', () => {
  it('sendPhoneOtp normalizes the phone to E.164 and, for register, carries name metadata', async () => {
    const { store } = await loadStore()
    await vi.waitFor(() => expect(store.getAuthSnapshot().status).toBe('signedOut'))

    const result = await store.sendPhoneOtp('050-123 4567', {
      isRegister: true,
      fullName: 'דנה כהן',
    })

    expect(result.ok).toBe(true)
    expect(authMocks.signInWithOtp).toHaveBeenCalledTimes(1)
    const arg = authMocks.signInWithOtp.mock.calls[0]?.[0] as {
      phone: string
      options: { shouldCreateUser: boolean; data?: { full_name: string } }
    }
    expect(arg.phone).toBe('+972501234567')
    expect(arg.options.shouldCreateUser).toBe(true)
    expect(arg.options.data?.full_name).toBe('דנה כהן')
    // No session yet — the code was only sent.
    expect(store.getAuthSnapshot().status).toBe('authenticating')
  })

  it('sendPhoneOtp for sign-in never creates a user and sends no metadata', async () => {
    const { store } = await loadStore()
    const result = await store.sendPhoneOtp('0501234567', { isRegister: false })

    expect(result.ok).toBe(true)
    const arg = authMocks.signInWithOtp.mock.calls[0]?.[0] as {
      phone: string
      options: { shouldCreateUser: boolean; data?: unknown }
    }
    expect(arg.options.shouldCreateUser).toBe(false)
    expect(arg.options.data).toBeUndefined()
  })

  it('sendPhoneOtp maps a provider error to a safe error state (no SMS provider configured)', async () => {
    authMocks.signInWithOtp.mockResolvedValue({ error: { message: 'phone provider not set up' } })
    const { store } = await loadStore()
    const result = await store.sendPhoneOtp('0501234567', { isRegister: false })

    expect(result.ok).toBe(false)
    expect(store.getAuthSnapshot().status).toBe('error')
  })

  it('verifyPhoneOtp verifies the code with type sms against the E.164 phone', async () => {
    const { store } = await loadStore()
    const result = await store.verifyPhoneOtp('0501234567', '123456')

    expect(result.ok).toBe(true)
    expect(authMocks.verifyOtp).toHaveBeenCalledWith({
      phone: '+972501234567',
      token: '123456',
      type: 'sms',
    })
  })

  it('verifyPhoneOtp maps a wrong/expired code to a safe error state', async () => {
    authMocks.verifyOtp.mockResolvedValue({ error: { message: 'token expired' } })
    const { store } = await loadStore()
    const result = await store.verifyPhoneOtp('0501234567', '000000')

    expect(result.ok).toBe(false)
    expect(store.getAuthSnapshot().status).toBe('error')
  })

  it('completePhoneProfile writes the full name metadata via updateUser', async () => {
    const { store } = await loadStore()
    const result = await store.completePhoneProfile('דנה כהן')

    expect(result.ok).toBe(true)
    expect(authMocks.updateUser).toHaveBeenCalledWith({
      data: expect.objectContaining({
        full_name: 'דנה כהן',
        first_name: 'דנה',
        last_name: 'כהן',
      }),
    })
  })

  it('completePhoneProfile rejects an empty name without calling updateUser', async () => {
    const { store } = await loadStore()
    const result = await store.completePhoneProfile('   ')

    expect(result.ok).toBe(false)
    expect(authMocks.updateUser).not.toHaveBeenCalled()
    expect(store.getAuthSnapshot().status).toBe('error')
  })
})

describe('WhatsApp phone attachment to the current account', () => {
  it('requests phone_change OTP without replacing the existing signed-in account', async () => {
    authMocks.getSession.mockResolvedValue({ data: { session: makeSession('google-owner') } })
    const { store } = await loadStore()
    const before = store.getAuthSnapshot()
    expect(await store.requestImportPhoneOtp('0501234567')).toEqual({ ok: true })
    expect(authMocks.updateUser).toHaveBeenCalledExactlyOnceWith({ phone: '+972501234567' })
    expect(authMocks.signInWithOtp).not.toHaveBeenCalled()
    expect(authMocks.signOut).not.toHaveBeenCalled()
    expect(store.getAuthSnapshot()).toEqual(before)
  })
  it('confirms a phone only through the phone_change challenge', async () => {
    const { store } = await loadStore()
    authMocks.verifyOtp.mockResolvedValue({
      error: null,
      data: {
        user: {
          id: 'google-owner',
          phone: '972501234567',
          phone_confirmed_at: '2026-01-01T00:00:00Z',
        },
      },
    })
    expect(await store.confirmImportPhoneOtp('0501234567', '123456')).toEqual({ ok: true })
    expect(authMocks.verifyOtp).toHaveBeenCalledExactlyOnceWith({
      phone: '+972501234567',
      token: '123456',
      type: 'phone_change',
    })
    expect(authMocks.signInWithOtp).not.toHaveBeenCalled()
  })
  it.each([{ phone: '972501234567' }, { phone: '972501234568', phone_confirmed_at: '2026-01-01' }])(
    'does not accept an unconfirmed or different phone: %j',
    async (user) => {
      const { store } = await loadStore()
      authMocks.verifyOtp.mockResolvedValue({ error: null, data: { user } })
      expect((await store.confirmImportPhoneOtp('0501234567', '123456')).ok).toBe(false)
    },
  )
  it('keeps the session after a provider rejection and never exposes its raw error', async () => {
    authMocks.getSession.mockResolvedValue({ data: { session: makeSession('google-owner') } })
    const { store } = await loadStore()
    authMocks.updateUser.mockResolvedValue({ error: { message: 'sensitive provider detail' } })
    expect(await store.requestImportPhoneOtp('0501234567')).toEqual({
      ok: false,
      message: he.auth.screens.phoneSendError,
    })
    expect(store.getAuthSnapshot().user?.id).toBe('google-owner')
    expect(store.getAuthSnapshot().status).toBe('signedIn')
  })
  it('rejects invalid phone and malformed OTP before contacting Auth', async () => {
    const { store } = await loadStore()
    expect((await store.requestImportPhoneOtp('123')).ok).toBe(false)
    expect((await store.confirmImportPhoneOtp('0501234567', '12x')).ok).toBe(false)
    expect(authMocks.updateUser).not.toHaveBeenCalled()
    expect(authMocks.verifyOtp).not.toHaveBeenCalled()
  })
})
