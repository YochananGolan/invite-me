import * as React from 'react'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { AuthModal } from './auth-modal'
import { AuthTab } from './auth-flow'
import { he } from '@/i18n/he'
import terms from '@/i18n/terms-he.json'

/**
 * AuthModal client-flow behavior (jsdom). The browser Supabase client is mocked
 * so the REAL `useAuth`/auth-store runs end to end (matching auth-store.test.ts
 * style): every provider action — Google OAuth and phone OTP — calls through to
 * these Supabase mocks. No real I/O happens.
 *
 * jsdom has no layout engine for `matchMedia`, so the modal's `useMediaQuery`
 * resolves to the mobile branch by default. We force the desktop branch via a
 * matchMedia mock so the tab strip (desktop entry) is exercised; the flow logic
 * is identical across surfaces.
 */
const supabaseAuthMocks = vi.hoisted(() => ({
  getSession: vi.fn().mockResolvedValue({ data: { session: null } }),
  onAuthStateChange: vi.fn().mockReturnValue({ data: { subscription: { unsubscribe: vi.fn() } } }),
  signInWithOtp: vi.fn().mockResolvedValue({ error: null }),
  signUp: vi.fn().mockResolvedValue({ error: null }),
  verifyOtp: vi.fn().mockResolvedValue({ error: null }),
  updateUser: vi.fn().mockResolvedValue({ error: null }),
  signOut: vi.fn().mockResolvedValue({ error: null }),
  signInWithOAuth: vi
    .fn()
    .mockResolvedValue({ data: { url: 'https://accounts.google.com' }, error: null }),
}))

vi.mock('@/lib/supabase/browser', () => ({
  getBrowserSupabaseClient: () => ({ auth: supabaseAuthMocks }),
}))

// AuthModal navigates to the dashboard on a completed sign-in/registration.
const routerMock = vi.hoisted(() => ({
  replace: vi.fn(),
  refresh: vi.fn(),
  push: vi.fn(),
}))
vi.mock('next/navigation', () => ({
  useRouter: () => routerMock,
}))

const t = he.auth.screens
const BASE = 'http://backend.local'

function mockDesktop(matches: boolean): void {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    configurable: true,
    value: (query: string) => ({
      matches,
      media: query,
      onchange: null,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }),
  })
}

function Host(props: Partial<React.ComponentProps<typeof AuthModal>> = {}): React.JSX.Element {
  const [open, setOpen] = React.useState(true)
  return <AuthModal open={open} onOpenChange={setOpen} {...props} />
}

async function typeOtp(user: ReturnType<typeof userEvent.setup>, code: string): Promise<void> {
  const first = screen.getByLabelText(`${t.otp.boxLabel} 1`)
  await user.click(first)
  await user.keyboard(code)
}

beforeEach(() => {
  process.env.NEXT_PUBLIC_API_BASE_URL = BASE
  mockDesktop(true)
  vi.clearAllMocks()
})

afterEach(() => {
  vi.restoreAllMocks()
  delete process.env.NEXT_PUBLIC_API_BASE_URL
})

describe('AuthModal', () => {
  it('requires explicit consent before phone or Google registration, including form submit', async () => {
    const user = userEvent.setup()
    render(<Host />)
    const phone = screen.getByLabelText(t.phoneStep.label)
    await user.type(phone, '0501234567')
    expect(screen.getByRole('checkbox')).not.toBeChecked()
    expect(screen.getByRole('button', { name: t.actions.continue })).toBeDisabled()
    expect(screen.getByRole('button', { name: t.register.googleButton })).toBeDisabled()
    const form = phone.closest('form')
    if (!form) throw new Error('Missing registration form')
    fireEvent.submit(form)
    await user.keyboard('{Enter}')
    expect(supabaseAuthMocks.signInWithOtp).not.toHaveBeenCalled()
    expect(supabaseAuthMocks.signInWithOAuth).not.toHaveBeenCalled()
    await user.click(screen.getByRole('checkbox'))
    expect(screen.getByRole('button', { name: t.actions.continue })).toBeEnabled()
    await user.click(screen.getByRole('checkbox'))
    expect(screen.getByRole('button', { name: t.actions.continue })).toBeDisabled()
  })

  it('opens the verbatim document without accepting it and returns focus on Escape', async () => {
    const user = userEvent.setup()
    render(<Host />)
    const link = screen.getByRole('button', { name: t.register.consentLink })
    await user.click(link)
    const dialog = screen.getByRole('dialog', { name: t.register.consentLink })
    for (const { text } of terms) {
      const normalize = (value: string) => value.replace(/\s+/g, ' ').trim()
      expect(normalize(dialog.textContent ?? '')).toContain(normalize(text))
    }
    expect(screen.getAllByRole('link', { name: 'gyapps1@gmail.com' })[0]).toHaveAttribute(
      'href',
      'mailto:gyapps1@gmail.com',
    )
    await user.keyboard('{Escape}')
    await waitFor(() => expect(link).toHaveFocus())
    expect(screen.queryByRole('dialog', { name: t.register.consentLink })).not.toBeInTheDocument()
    expect(screen.getByRole('checkbox')).not.toBeChecked()
    await user.click(link)
    await user.click(screen.getByRole('button', { name: t.register.closeTerms }))
    expect(screen.getByRole('checkbox')).not.toBeChecked()
    await user.click(screen.getByRole('tab', { name: t.signIn.tab }))
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: t.actions.continue })).toBeEnabled()
  })

  it('opens on the register tab by default (title block + register Google label)', () => {
    render(<Host />)
    expect(screen.getByRole('tab', { name: t.register.tab })).toHaveAttribute(
      'aria-selected',
      'true',
    )
    expect(screen.getByText(t.register.title)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: t.register.googleButton })).toBeInTheDocument()
  })

  it('switches to the sign-in tab: no title block, sign-in Google label', async () => {
    const user = userEvent.setup()
    render(<Host />)

    await user.click(screen.getByRole('tab', { name: t.signIn.tab }))

    expect(screen.queryByText(t.register.title)).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: t.signIn.googleButton })).toBeInTheDocument()
  })

  it('blocks המשך on an invalid phone and does not send an OTP', async () => {
    const user = userEvent.setup()
    render(<Host />)

    if (screen.queryByRole('checkbox')) await user.click(screen.getByRole('checkbox'))
    await user.type(screen.getByLabelText(t.phoneStep.label), '123')
    await user.click(screen.getByRole('button', { name: t.actions.continue }))

    expect(screen.getByText(t.validation.phoneInvalid)).toBeInTheDocument()
    expect(supabaseAuthMocks.signInWithOtp).not.toHaveBeenCalled()
  })

  it('surfaces a phone provider error and remains on the entry step', async () => {
    supabaseAuthMocks.signInWithOtp.mockResolvedValueOnce({
      error: { message: 'SMS provider unavailable' },
    })
    const user = userEvent.setup()
    render(<Host />)

    if (screen.queryByRole('checkbox')) await user.click(screen.getByRole('checkbox'))
    await user.type(screen.getByLabelText(t.phoneStep.label), '0501234567')
    await user.click(screen.getByRole('button', { name: t.actions.continue }))

    expect(await screen.findByText(t.phoneSendError)).toBeInTheDocument()
    expect(screen.getByLabelText(t.phoneStep.label)).toBeInTheDocument()
  })

  it('runs the full register flow: phone → OTP → full-name → complete', async () => {
    const user = userEvent.setup()
    const onOpenChange = vi.fn()
    render(<AuthModal open onOpenChange={onOpenChange} defaultTab={AuthTab.Register} />)

    // Phone step → real signInWithOtp with E.164 phone + register metadata.
    if (screen.queryByRole('checkbox')) await user.click(screen.getByRole('checkbox'))
    await user.type(screen.getByLabelText(t.phoneStep.label), '0501234567')
    await user.click(screen.getByRole('button', { name: t.actions.continue }))
    await waitFor(() => expect(supabaseAuthMocks.signInWithOtp).toHaveBeenCalledTimes(1))
    expect(supabaseAuthMocks.signInWithOtp).toHaveBeenCalledWith(
      expect.objectContaining({
        phone: '+972501234567',
        options: expect.objectContaining({ shouldCreateUser: true }),
      }),
    )

    // OTP step → real verifyOtp (type 'sms').
    expect(await screen.findByText(t.otp.title)).toBeInTheDocument()
    await typeOtp(user, '123456')
    await user.click(screen.getByRole('button', { name: t.actions.confirm }))
    await waitFor(() => expect(supabaseAuthMocks.verifyOtp).toHaveBeenCalledTimes(1))
    expect(supabaseAuthMocks.verifyOtp).toHaveBeenCalledWith(
      expect.objectContaining({ phone: '+972501234567', token: '123456', type: 'sms' }),
    )

    // Full-name step (register only) → updateUser writes the name metadata.
    expect(await screen.findByText(t.fullNameStep.title)).toBeInTheDocument()
    await user.type(screen.getByLabelText(he.auth.fullNameLabel), 'דנה כהן')
    await user.click(screen.getByRole('button', { name: t.actions.confirm }))

    await waitFor(() => expect(supabaseAuthMocks.updateUser).toHaveBeenCalledTimes(1))
    expect(supabaseAuthMocks.updateUser).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ full_name: 'דנה כהן' }),
      }),
    )
    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false))
  })

  it('sign-in flow completes after OTP with no full-name step', async () => {
    const user = userEvent.setup()
    const onOpenChange = vi.fn()
    render(<AuthModal open onOpenChange={onOpenChange} defaultTab={AuthTab.SignIn} />)

    if (screen.queryByRole('checkbox')) await user.click(screen.getByRole('checkbox'))
    await user.type(screen.getByLabelText(t.phoneStep.label), '0501234567')
    await user.click(screen.getByRole('button', { name: t.actions.continue }))
    await waitFor(() => expect(supabaseAuthMocks.signInWithOtp).toHaveBeenCalledTimes(1))
    // Sign-in never silently creates a user.
    expect(supabaseAuthMocks.signInWithOtp).toHaveBeenCalledWith(
      expect.objectContaining({
        phone: '+972501234567',
        options: expect.objectContaining({ shouldCreateUser: false }),
      }),
    )

    await typeOtp(user, '123456')
    await user.click(screen.getByRole('button', { name: t.actions.confirm }))

    await waitFor(() => expect(supabaseAuthMocks.verifyOtp).toHaveBeenCalledTimes(1))
    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false))
    expect(supabaseAuthMocks.updateUser).not.toHaveBeenCalled()
    // A completed sign-in must navigate to the dashboard, not just close the
    // modal (the server guard only re-runs on navigation).
    await waitFor(() => expect(routerMock.replace).toHaveBeenCalledWith('/dashboard'))
  })

  it('blocks אישור on OTP until 6 digits are present', async () => {
    const user = userEvent.setup()
    render(<Host />)

    if (screen.queryByRole('checkbox')) await user.click(screen.getByRole('checkbox'))
    await user.type(screen.getByLabelText(t.phoneStep.label), '0501234567')
    await user.click(screen.getByRole('button', { name: t.actions.continue }))
    await screen.findByText(t.otp.title)

    await typeOtp(user, '123')
    await user.click(screen.getByRole('button', { name: t.actions.confirm }))

    expect(screen.getByText(t.validation.otpIncomplete)).toBeInTheDocument()
    expect(supabaseAuthMocks.verifyOtp).not.toHaveBeenCalled()
  })

  it('surfaces a failed OTP verification and keeps the OTP step open', async () => {
    supabaseAuthMocks.verifyOtp.mockResolvedValueOnce({ error: { message: 'קוד שפג תוקפו' } })
    const user = userEvent.setup()
    render(<Host />)

    if (screen.queryByRole('checkbox')) await user.click(screen.getByRole('checkbox'))
    await user.type(screen.getByLabelText(t.phoneStep.label), '0501234567')
    await user.click(screen.getByRole('button', { name: t.actions.continue }))
    await screen.findByText(t.otp.title)
    await typeOtp(user, '123456')
    await user.click(screen.getByRole('button', { name: t.actions.confirm }))

    expect(await screen.findByRole('alert')).toHaveTextContent(t.phoneVerifyError)
    expect(screen.getByText(t.otp.title)).toBeInTheDocument()
  })

  it('requires a name after register OTP verification', async () => {
    const user = userEvent.setup()
    render(<Host />)

    if (screen.queryByRole('checkbox')) await user.click(screen.getByRole('checkbox'))
    await user.type(screen.getByLabelText(t.phoneStep.label), '0501234567')
    await user.click(screen.getByRole('button', { name: t.actions.continue }))
    await screen.findByText(t.otp.title)
    await typeOtp(user, '123456')
    await user.click(screen.getByRole('button', { name: t.actions.confirm }))
    await screen.findByText(t.fullNameStep.title)

    await user.click(screen.getByRole('button', { name: t.actions.confirm }))

    expect(screen.getByText(t.validation.nameRequired)).toBeInTheDocument()
    expect(supabaseAuthMocks.updateUser).not.toHaveBeenCalled()
  })

  it('חזרה לעמוד הקודם returns from the OTP step to the phone step', async () => {
    const user = userEvent.setup()
    render(<Host />)

    if (screen.queryByRole('checkbox')) await user.click(screen.getByRole('checkbox'))
    await user.type(screen.getByLabelText(t.phoneStep.label), '0501234567')
    await user.click(screen.getByRole('button', { name: t.actions.continue }))
    await screen.findByText(t.otp.title)
    expect(supabaseAuthMocks.signInWithOtp).toHaveBeenCalledTimes(1)

    // Resend starts on a cooldown (SMS-abuse guard) and is covered in
    // otp-step.test.tsx; here we only assert the OTP → phone back-navigation.
    await user.click(screen.getByRole('button', { name: t.otp.back }))
    expect(await screen.findByLabelText(t.phoneStep.label)).toBeInTheDocument()
  })

  it('Google button starts the real OAuth flow without advancing the step', async () => {
    const user = userEvent.setup()
    render(<Host />)

    await user.click(screen.getByRole('checkbox'))
    await user.click(screen.getByRole('button', { name: t.register.googleButton }))
    await waitFor(() => expect(supabaseAuthMocks.signInWithOAuth).toHaveBeenCalledTimes(1))
    expect(supabaseAuthMocks.signInWithOAuth).toHaveBeenCalledWith(
      expect.objectContaining({
        provider: 'google',
        options: expect.objectContaining({
          redirectTo: expect.stringContaining('/auth/callback'),
        }),
      }),
    )
    // Still on the entry step (the real flow redirects the browser; jsdom does not).
    expect(screen.getByLabelText(t.phoneStep.label)).toBeInTheDocument()
  })

  describe('mobile surface (matchMedia = false)', () => {
    beforeEach(() => mockDesktop(false))

    it('renders the entry step as a full-screen panel and advances to the OTP bottom-sheet', async () => {
      const user = userEvent.setup()
      render(<Host />)

      // Entry panel (full-screen) is present on mobile.
      expect(screen.getByLabelText(t.phoneStep.label)).toBeInTheDocument()

      if (screen.queryByRole('checkbox')) await user.click(screen.getByRole('checkbox'))
      await user.type(screen.getByLabelText(t.phoneStep.label), '0501234567')
      await user.click(screen.getByRole('button', { name: t.actions.continue }))

      // OTP step surfaces (bottom-sheet) with its boxes.
      expect(await screen.findByText(t.otp.title)).toBeInTheDocument()
      expect(screen.getByRole('group', { name: t.otp.inputGroupLabel })).toBeInTheDocument()
    })
  })
})
