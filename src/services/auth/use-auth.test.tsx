import { render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { useAuth } from './use-auth'

/**
 * `useAuth` hook test (jsdom): the hook reflects the single store's state via
 * `useSyncExternalStore` and re-renders when an auth event fires. Supabase is
 * mocked at the browser-client factory boundary.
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
  vi.clearAllMocks()
})

function StatusProbe(): React.JSX.Element {
  const auth = useAuth()
  return (
    <div>
      <span data-testid="status">{auth.status}</span>
      <span data-testid="email">{auth.user?.email ?? ''}</span>
    </div>
  )
}

describe('useAuth', () => {
  it('exposes the resolved session state and reacts to auth events', async () => {
    render(<StatusProbe />)

    // Resolves out of initialising to signedOut (no session).
    await waitFor(() => {
      expect(screen.getByTestId('status').textContent).toBe('signedOut')
    })

    // A SIGNED_IN event flows through the store into the hook.
    authChangeCallback?.('SIGNED_IN', {
      user: { id: 'uuid-9', email: 'hook@b.com' },
      access_token: 'tok',
    })
    await waitFor(() => {
      expect(screen.getByTestId('status').textContent).toBe('signedIn')
      expect(screen.getByTestId('email').textContent).toBe('hook@b.com')
    })
  })
})
