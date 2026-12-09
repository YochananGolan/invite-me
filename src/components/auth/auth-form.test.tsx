import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { server } from '@/test/msw/server'
import { he } from '@/i18n/he'

/**
 * Minimal auth form behavior (jsdom). The browser Supabase client is mocked at
 * the factory boundary; `/api/auth/*` is MSW-mocked (setup.ts owns the MSW
 * lifecycle). The form must read state ONLY from the store and drive the store
 * actions — never Supabase/localStorage directly.
 */

type AuthChangeCallback = (
  event: string,
  session: { user: { id: string; email: string | null }; access_token: string } | null,
) => void

const authMocks = vi.hoisted(() => ({
  getSession: vi.fn(),
  onAuthStateChange: vi.fn(),
  signInWithOtp: vi.fn(),
  signUp: vi.fn(),
  verifyOtp: vi.fn(),
  signOut: vi.fn(),
  getClient: vi.fn(),
}))

vi.mock('@/lib/supabase/browser', () => ({
  getBrowserSupabaseClient: () => authMocks.getClient(),
}))

const BASE = 'http://backend.local'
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
  authMocks.signOut.mockResolvedValue({ error: null })
  authMocks.getClient.mockReturnValue({
    auth: {
      getSession: authMocks.getSession,
      onAuthStateChange: authMocks.onAuthStateChange,
      signInWithOtp: authMocks.signInWithOtp,
      signUp: authMocks.signUp,
      verifyOtp: authMocks.verifyOtp,
      signOut: authMocks.signOut,
    },
  })
})

afterEach(() => {
  vi.resetModules()
  vi.clearAllMocks()
  delete process.env.NEXT_PUBLIC_API_BASE_URL
})

// The store is a module singleton that captures the onAuthStateChange callback
// on first init, so each test re-imports a fresh component + store (paired with
// vi.resetModules() above) to get a clean authority and a live callback.
async function renderForm() {
  const { AuthForm } = await import('./auth-form')
  return render(<AuthForm />)
}

describe('AuthForm', () => {
  it('renders the sign-in view once the session resolves to signedOut', async () => {
    await renderForm()
    await waitFor(() => {
      expect(screen.getByRole('button', { name: he.auth.signInSubmit })).toBeInTheDocument()
    })
  })

  it('switches to the sign-up view and submits, showing the check-email notice', async () => {
    server.use(
      http.post(`${BASE}/api/auth/check-email`, () => HttpResponse.json({ exists: false })),
    )
    const user = userEvent.setup()
    await renderForm()
    await waitFor(() =>
      expect(screen.getByRole('button', { name: he.auth.signInSubmit })).toBeInTheDocument(),
    )

    await user.click(screen.getByRole('button', { name: he.auth.toSignUp }))
    await user.type(screen.getByLabelText(he.auth.fullNameLabel), 'דנה כהן')
    await user.type(screen.getByLabelText(he.auth.emailLabel), 'new@b.com')
    await user.click(screen.getByRole('button', { name: he.auth.signUpSubmit }))

    await waitFor(() => {
      expect(screen.getByRole('status')).toHaveTextContent(he.auth.checkEmailNotice)
    })
    expect(authMocks.signInWithOtp).toHaveBeenCalledTimes(1)
  })

  it('shows a safe error message when sign-in reports user_not_found', async () => {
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
    const user = userEvent.setup()
    await renderForm()
    await waitFor(() =>
      expect(screen.getByRole('button', { name: he.auth.signInSubmit })).toBeInTheDocument(),
    )

    await user.type(screen.getByLabelText(he.auth.emailLabel), 'nobody@b.com')
    await user.click(screen.getByRole('button', { name: he.auth.signInSubmit }))

    await waitFor(() => {
      expect(screen.getByText(/לא רשום/)).toBeInTheDocument()
    })
  })

  it('switches to reset and shows the neutral reset notice', async () => {
    server.use(http.post(`${BASE}/api/auth/reset-password`, () => HttpResponse.json({ data: {} })))
    const user = userEvent.setup()
    await renderForm()
    await waitFor(() =>
      expect(screen.getByRole('button', { name: he.auth.signInSubmit })).toBeInTheDocument(),
    )

    await user.click(screen.getByRole('button', { name: he.auth.toReset }))
    await user.type(screen.getByLabelText(he.auth.emailLabel), 'a@b.com')
    await user.click(screen.getByRole('button', { name: he.auth.resetSubmit }))

    await waitFor(() => {
      expect(screen.getByRole('status')).toHaveTextContent(he.auth.resetSentNotice)
    })
  })

  it('renders the signed-in identity and triggers logout', async () => {
    const user = userEvent.setup()
    await renderForm()
    await waitFor(() =>
      expect(screen.getByRole('button', { name: he.auth.signInSubmit })).toBeInTheDocument(),
    )

    authChangeCallback?.('SIGNED_IN', {
      user: { id: 'uuid-1', email: 'me@b.com' },
      access_token: 'tok',
    })
    await waitFor(() => {
      expect(screen.getByText('me@b.com')).toBeInTheDocument()
    })

    await user.click(screen.getByRole('button', { name: he.auth.signOut }))
    expect(authMocks.signOut).toHaveBeenCalledTimes(1)
  })
})
