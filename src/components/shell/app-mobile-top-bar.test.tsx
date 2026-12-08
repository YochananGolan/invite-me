import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe } from 'vitest-axe'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { AppMobileTopBar } from './app-mobile-top-bar'
import { he } from '@/i18n/he'

// The mobile logout button reuses the shared `useLogout`, which calls the auth
// store `signOut()` and then navigates. Mock both the auth hook and the router
// so this jsdom test exercises the real control wiring (not Supabase).
const signOut = vi.fn<() => Promise<{ ok: boolean }>>(() => Promise.resolve({ ok: true }))
const replace = vi.fn()
const refresh = vi.fn()

vi.mock('@/services/auth/use-auth', () => ({
  useAuth: () => ({ signOut }),
}))

vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace, refresh }),
}))

beforeEach(() => {
  vi.clearAllMocks()
  signOut.mockResolvedValue({ ok: true })
})

describe('AppMobileTopBar', () => {
  it('renders a logout button with the shared logout label', () => {
    render(<AppMobileTopBar title={he.appShell.previewTitle} />)
    expect(screen.getByRole('button', { name: he.appShell.logout })).toBeInTheDocument()
  })

  it('invokes the shared sign-out authority when the logout button is clicked', async () => {
    const user = userEvent.setup()
    render(<AppMobileTopBar title={he.appShell.previewTitle} />)

    await user.click(screen.getByRole('button', { name: he.appShell.logout }))
    expect(signOut).toHaveBeenCalledTimes(1)
  })

  it('has no axe violations', async () => {
    const { container } = render(<AppMobileTopBar title={he.appShell.previewTitle} />)
    expect(await axe(container)).toHaveNoViolations()
  })
})
