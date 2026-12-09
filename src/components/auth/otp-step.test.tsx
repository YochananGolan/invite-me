import { act, fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { he } from '@/i18n/he'
import { OtpStep } from './otp-step'

const t = he.auth.screens

/** The resend link is disabled for this many seconds after a code is sent. */
const COOLDOWN = 60

function renderStep(overrides: Partial<React.ComponentProps<typeof OtpStep>> = {}) {
  const props = {
    code: '',
    onCodeChange: vi.fn(),
    onConfirm: vi.fn(),
    onResend: vi.fn(),
    onBack: vi.fn(),
    ...overrides,
  }
  render(<OtpStep {...props} />)
  return props
}

describe('OtpStep', () => {
  it('renders the labelled OTP group, confirm, and back actions', () => {
    renderStep()

    expect(screen.getByText(t.otp.title)).toBeInTheDocument()
    expect(screen.getByRole('group', { name: t.otp.inputGroupLabel })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: t.actions.confirm })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: t.otp.back })).toBeInTheDocument()
  })

  it('raises confirm, back, and code-change callbacks', async () => {
    const user = userEvent.setup()
    const props = renderStep()

    await user.type(screen.getByLabelText(`${t.otp.boxLabel} 1`), '1')
    await user.click(screen.getByRole('button', { name: t.actions.confirm }))
    await user.click(screen.getByRole('button', { name: t.otp.back }))

    expect(props.onCodeChange).toHaveBeenCalledWith('1')
    expect(props.onConfirm).toHaveBeenCalledTimes(1)
    expect(props.onBack).toHaveBeenCalledTimes(1)
  })

  it('renders an alert and disables navigation actions while submitting', () => {
    renderStep({ code: '123', error: t.validation.otpIncomplete, isSubmitting: true })

    expect(screen.getByRole('alert')).toHaveTextContent(t.validation.otpIncomplete)
    expect(screen.getByRole('button', { name: t.otp.back })).toBeDisabled()
  })

  describe('resend cooldown (SMS-abuse guard)', () => {
    beforeEach(() => {
      vi.useFakeTimers()
    })
    afterEach(() => {
      vi.useRealTimers()
    })

    it('starts in cooldown: resend is disabled and shows the countdown, not the plain label', () => {
      renderStep()

      // A code was just sent on mount, so resend is immediately on cooldown.
      const cooldownButton = screen.getByRole('button', {
        name: t.otp.resendCooldown.replace('{time}', '1:00'),
      })
      expect(cooldownButton).toBeDisabled()
      // The plain resend label is NOT shown while cooling down.
      expect(screen.queryByRole('button', { name: t.otp.resend })).not.toBeInTheDocument()
    })

    it('does not call onResend while cooling down', () => {
      const props = renderStep()

      // fireEvent is synchronous and plays nicely with fake timers (unlike
      // userEvent). A disabled button swallows the click regardless.
      fireEvent.click(
        screen.getByRole('button', {
          name: t.otp.resendCooldown.replace('{time}', '1:00'),
        }),
      )
      expect(props.onResend).not.toHaveBeenCalled()
    })

    it('enables resend after the cooldown elapses, then calls onResend and restarts the cooldown', () => {
      const props = renderStep()

      // Run out the cooldown.
      act(() => {
        vi.advanceTimersByTime(COOLDOWN * 1000)
      })

      const resendButton = screen.getByRole('button', { name: t.otp.resend })
      expect(resendButton).toBeEnabled()

      fireEvent.click(resendButton)
      expect(props.onResend).toHaveBeenCalledTimes(1)

      // Clicking restarts the cooldown — the plain label is gone again.
      expect(screen.queryByRole('button', { name: t.otp.resend })).not.toBeInTheDocument()
      expect(
        screen.getByRole('button', { name: t.otp.resendCooldown.replace('{time}', '1:00') }),
      ).toBeDisabled()
    })
  })
})
