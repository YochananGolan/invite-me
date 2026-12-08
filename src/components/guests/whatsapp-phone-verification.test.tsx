import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { WhatsAppPhoneVerification } from './whatsapp-phone-verification'
import { he } from '@/i18n/he'
const mocks = vi.hoisted(() => ({ request: vi.fn(), confirm: vi.fn() }))
vi.mock('@/services/auth/auth-store', () => ({
  requestImportPhoneOtp: mocks.request,
  confirmImportPhoneOtp: mocks.confirm,
}))
beforeEach(() => {
  vi.resetAllMocks()
  mocks.request.mockResolvedValue({ ok: true })
  mocks.confirm.mockResolvedValue({ ok: true })
})
afterEach(() => vi.useRealTimers())
const t = he.whatsappImport
describe('WhatsApp phone verification', () => {
  it('requires a complete OTP before continuing and retains input after a wrong code', async () => {
    const verified = vi.fn()
    const user = userEvent.setup()
    mocks.confirm.mockResolvedValueOnce({ ok: false, message: he.auth.screens.phoneVerifyError })
    render(<WhatsAppPhoneVerification onVerified={verified} />)
    await user.type(screen.getByLabelText(t.phoneField), '0501234567')
    await user.click(screen.getByRole('button', { name: t.sendCode }))
    expect(mocks.request).toHaveBeenCalledExactlyOnceWith('0501234567')
    expect(await screen.findByRole('button', { name: t.confirmCode })).toBeDisabled()
    const first = screen.getByLabelText(he.auth.screens.otp.boxLabel + ' 1')
    await user.click(first)
    await user.paste('123456')
    await user.click(screen.getByRole('button', { name: t.confirmCode }))
    expect(await screen.findByRole('alert')).toHaveTextContent(he.auth.screens.phoneVerifyError)
    expect(verified).not.toHaveBeenCalled()
    await user.click(screen.getByRole('button', { name: t.confirmCode }))
    await waitFor(() => expect(verified).toHaveBeenCalledOnce())
    expect(mocks.confirm).toHaveBeenCalledWith('0501234567', '123456')
  })
  it('blocks immediate resend and enables it after sixty seconds', async () => {
    vi.useFakeTimers()
    render(<WhatsAppPhoneVerification onVerified={vi.fn()} />)
    fireEvent.change(screen.getByLabelText(t.phoneField), { target: { value: '0501234567' } })
    await act(async () => fireEvent.click(screen.getByRole('button', { name: t.sendCode })))
    expect(screen.getByRole('button', { name: /שליחת קוד מחדש/ })).toBeDisabled()
    for (let second = 0; second < 60; second++) {
      await act(async () => vi.advanceTimersByTimeAsync(1000))
    }
    expect(screen.getByRole('button', { name: t.resendCode })).toBeEnabled()
    await act(async () => fireEvent.click(screen.getByRole('button', { name: t.resendCode })))
    expect(mocks.request).toHaveBeenCalledTimes(2)
  })
})
