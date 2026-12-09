import * as React from 'react'
import { act, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { he } from '@/i18n/he'

/**
 * /verify-email receiver page (jsdom). The browser Supabase client is mocked so
 * the REAL `useAuth`/auth-store settles the session on mount (same style as
 * auth-store.test.ts). `useRouter` is mocked so we can assert the hand-off to
 * /dashboard once the session is signed in. No real I/O happens.
 *
 * The auth store is a MODULE SINGLETON that latches its session once settled, so
 * each test re-imports a fresh store + page via `vi.resetModules()` + dynamic
 * import (mirrors auth-store.test.ts) — otherwise a signed-in state from one
 * test would leak into the next.
 */
const replaceMock = vi.fn()

vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: replaceMock, push: vi.fn() }),
}))

const supabaseAuthMocks = vi.hoisted(() => ({
  getSession: vi.fn(),
  onAuthStateChange: vi.fn().mockReturnValue({ data: { subscription: { unsubscribe: vi.fn() } } }),
}))

vi.mock('@/lib/supabase/browser', () => ({
  getBrowserSupabaseClient: () => ({ auth: supabaseAuthMocks }),
}))

const t = he.auth.verifyEmailPage

/** Fresh page module (and thus a fresh auth-store singleton) per test. */
async function loadPage() {
  const mod = await import('./page')
  return mod.default
}

beforeEach(() => {
  vi.clearAllMocks()
  supabaseAuthMocks.getSession.mockResolvedValue({ data: { session: null } })
  supabaseAuthMocks.onAuthStateChange.mockReturnValue({
    data: { subscription: { unsubscribe: vi.fn() } },
  })
})

afterEach(() => {
  vi.resetModules()
  vi.useRealTimers()
})

describe('VerifyEmailPage', () => {
  it('routes to /dashboard once the session settles to signed-in', async () => {
    supabaseAuthMocks.getSession.mockResolvedValue({
      data: { session: { user: { id: 'u1', email: 'a@b.com' }, access_token: 'tok' } },
    })
    const VerifyEmailPage = await loadPage()

    render(<VerifyEmailPage />)

    await waitFor(() => expect(replaceMock).toHaveBeenCalledWith('/dashboard'))
    expect(screen.getByRole('status')).toHaveTextContent(t.success)
  })

  it('shows the settling copy while no session has resolved', async () => {
    const VerifyEmailPage = await loadPage()
    render(<VerifyEmailPage />)
    expect(screen.getByRole('status')).toHaveTextContent(t.settling)
    expect(replaceMock).not.toHaveBeenCalled()
  })

  it('shows the error state (with a home link) when the link never settles a session', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    const VerifyEmailPage = await loadPage()
    render(<VerifyEmailPage />)

    // Advance past the grace window without a session arriving. Wrap in act so
    // the setTimeout-driven state update is flushed into the render.
    await act(async () => {
      await vi.advanceTimersByTimeAsync(8000)
    })

    expect(screen.getByRole('status')).toHaveTextContent(t.error)
    expect(screen.getByRole('link', { name: t.backToHome })).toHaveAttribute('href', '/')
    expect(replaceMock).not.toHaveBeenCalled()
  })
})
