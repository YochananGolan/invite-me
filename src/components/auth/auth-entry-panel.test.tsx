import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { he } from '@/i18n/he'
import { AuthTab } from './auth-flow'
import { AuthEntryPanel } from './auth-entry-panel'

const t = he.auth.screens

function renderPanel(overrides: Partial<React.ComponentProps<typeof AuthEntryPanel>> = {}) {
  const props: React.ComponentProps<typeof AuthEntryPanel> = {
    mode: AuthTab.Register,
    phone: '',
    hasAcceptedTerms: true,
    onTermsChange: vi.fn(),
    onPhoneChange: vi.fn(),
    onContinue: vi.fn(),
    onCancel: vi.fn(),
    onGoogle: vi.fn(),
    ...overrides,
  }
  return { ...render(<AuthEntryPanel {...props} />), props }
}

describe('AuthEntryPanel', () => {
  it('renders register copy and the Google provider action', () => {
    renderPanel()

    expect(screen.getByText(t.register.title)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: t.register.googleButton })).toBeInTheDocument()
  })

  it('renders sign-in copy without the register title block', () => {
    renderPanel({ mode: AuthTab.SignIn })

    expect(screen.queryByText(t.register.title)).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: t.signIn.googleButton })).toBeInTheDocument()
  })

  it('raises field and action callbacks through user interactions', async () => {
    const user = userEvent.setup()
    const onPhoneChange = vi.fn()
    const onContinue = vi.fn()
    const onCancel = vi.fn()
    const onGoogle = vi.fn()
    renderPanel({ onPhoneChange, onContinue, onCancel, onGoogle })

    await user.type(screen.getByLabelText(t.phoneStep.label), '0501234567')
    await user.click(screen.getByRole('button', { name: t.register.googleButton }))
    await user.click(screen.getByRole('button', { name: t.actions.cancel }))
    await user.click(screen.getByRole('button', { name: t.actions.continue }))

    expect(onPhoneChange).toHaveBeenCalled()
    expect(onGoogle).toHaveBeenCalledTimes(1)
    expect(onCancel).toHaveBeenCalledTimes(1)
    expect(onContinue).toHaveBeenCalledTimes(1)
  })

  it('shows the phone error and disables actions while submitting', () => {
    renderPanel({ phoneError: t.validation.phoneInvalid, isSubmitting: true })

    expect(screen.getByText(t.validation.phoneInvalid)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: t.register.googleButton })).toBeDisabled()
    expect(screen.getByRole('button', { name: t.actions.cancel })).toBeDisabled()
  })
})
