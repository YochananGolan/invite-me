import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { ReactNode } from 'react'
import { InvitationSendPage } from './invitation-send-page'
import { he } from '@/i18n/he'
import { makeEvent } from '@/test/fixtures/dashboard'
import { makeGuest } from '@/test/fixtures/guest-list'
const mocks = vi.hoisted(() => ({
  getEvent: vi.fn(),
  listGuests: vi.fn(),
  sendSms: vi.fn(),
  sendWhatsApp: vi.fn(),
  finish: vi.fn(),
  replace: vi.fn(),
}))
const router = { replace: mocks.replace }
vi.mock('next/navigation', () => ({
  useRouter: () => router,
  useSearchParams: () => ({ get: () => 'test-event' }),
}))
vi.mock('./step-four-shell', () => ({
  StepFourShell: ({ children }: { children: ReactNode }) => <main>{children}</main>,
}))
vi.mock('@/services/events/event-save-service', () => ({ getSavedEvent: mocks.getEvent }))
vi.mock('@/services/events/dashboard-service', () => ({ finalizeSentEvent: mocks.finish }))
vi.mock('@/services/guests/guest-creation-service', () => ({ listEventGuests: mocks.listGuests }))
vi.mock('@/services/messaging/messaging-service', () => ({
  messagingService: { sendSms: mocks.sendSms, sendWhatsAppEventInvite: mocks.sendWhatsApp },
}))
beforeEach(() => {
  vi.resetAllMocks()
  vi.stubEnv('NEXT_PUBLIC_INVITATION_BASE_URL', 'https://invites.example.test')
  mocks.getEvent.mockResolvedValue({
    ok: true,
    data: makeEvent('test-event', '2099-01-01', { event_details: { progress_step: 4 } }),
  })
  mocks.listGuests.mockResolvedValue({ ok: true, data: [makeGuest('test-guest')] })
  mocks.sendSms.mockResolvedValue({ ok: true, data: { success: true, sent: 1 } })
  mocks.sendWhatsApp.mockResolvedValue({ ok: true, data: { sent: 1, failed: [] } })
  mocks.finish.mockResolvedValue({ ok: true })
})
afterEach(() => vi.unstubAllEnvs())
describe('InvitationSendPage delivery completion', () => {
  it.each([he.invitationSending.sendWhatsApp, he.invitationSending.sendSms])(
    'finishes %s and opens dashboard',
    async (label) => {
      render(<InvitationSendPage />)
      await userEvent.click(await screen.findByRole('button', { name: label }))
      await waitFor(() => expect(mocks.replace).toHaveBeenCalledWith('/dashboard'))
      expect(mocks.finish).toHaveBeenCalledOnce()
    },
  )
  it.each([
    { sent: 0, failed: [{ guestId: 'test-guest' }] },
    { sent: 1, failed: [{ guestId: 'other' }] },
    { sent: 0, failed: [] },
  ])('finishes after a handled WhatsApp response %j', async (result) => {
    mocks.sendWhatsApp.mockResolvedValue({ ok: true, data: result })
    render(<InvitationSendPage />)
    await userEvent.click(
      await screen.findByRole('button', { name: he.invitationSending.sendWhatsApp }),
    )
    await waitFor(() => expect(mocks.replace).toHaveBeenCalledWith('/dashboard'))
  })
  it('stays on sending after an API failure and retains accepted recipients on retry', async () => {
    mocks.sendWhatsApp.mockResolvedValueOnce({ ok: false, error: { kind: 'network' } })
    mocks.listGuests
      .mockResolvedValueOnce({ ok: true, data: [makeGuest('sent'), makeGuest('pending')] })
      .mockResolvedValue({
        ok: true,
        data: [makeGuest('sent', { invitation_channel: 'whatsapp' }), makeGuest('pending')],
      })
    render(<InvitationSendPage />)
    await userEvent.click(
      await screen.findByRole('button', { name: he.invitationSending.sendWhatsApp }),
    )
    expect(await screen.findByRole('alert')).toHaveTextContent(he.invitationSending.sendError)
    expect(mocks.finish).not.toHaveBeenCalled()
    expect(mocks.replace).not.toHaveBeenCalled()
    await userEvent.click(screen.getByRole('button', { name: he.invitationSending.sendWhatsApp }))
    expect(mocks.sendWhatsApp).toHaveBeenLastCalledWith({
      eventId: 'test-event',
      guestIds: ['pending'],
    })
    await waitFor(() => expect(mocks.replace).toHaveBeenCalledWith('/dashboard'))
  })
  it('resumes finalization without sending already handled invitations again', async () => {
    mocks.listGuests.mockResolvedValue({
      ok: true,
      data: [makeGuest('test-guest', { invitation_channel: 'sms' })],
    })
    render(<InvitationSendPage />)
    await userEvent.click(
      await screen.findByRole('button', { name: he.invitationSending.retryFinish }),
    )
    await waitFor(() => expect(mocks.replace).toHaveBeenCalledWith('/dashboard'))
    expect(mocks.sendSms).not.toHaveBeenCalled()
    expect(mocks.sendWhatsApp).not.toHaveBeenCalled()
  })
  it('redirects unpaid events to packages before allowing sends', async () => {
    mocks.getEvent.mockResolvedValue({
      ok: true,
      data: makeEvent('test-event', '2099-01-01', { selected_plan: null }),
    })
    render(<InvitationSendPage />)
    await waitFor(() =>
      expect(mocks.replace).toHaveBeenCalledWith('/create/packages?eventId=test-event'),
    )
    expect(mocks.sendSms).not.toHaveBeenCalled()
    expect(mocks.sendWhatsApp).not.toHaveBeenCalled()
  })
})

describe('SMS response handling', () => {
  it.each([
    { success: false, sent: 0, failed: 1 },
    { success: true, sent: 0, failed: 0 },
  ])('finishes a handled zero-send response %j', async (result) => {
    mocks.sendSms.mockResolvedValue({ ok: true, data: result })
    render(<InvitationSendPage />)
    await userEvent.click(await screen.findByRole('button', { name: he.invitationSending.sendSms }))
    await waitFor(() => expect(mocks.replace).toHaveBeenCalledWith('/dashboard'))
    expect(mocks.sendSms).toHaveBeenCalledWith(
      expect.objectContaining({
        message: expect.stringContaining('https://invites.example.test/test-event/test-guest'),
      }),
    )
  })
  it('retains the page when the SMS API fails', async () => {
    mocks.sendSms.mockResolvedValue({ ok: false, error: { kind: 'http', message: 'Unavailable' } })
    render(<InvitationSendPage />)
    await userEvent.click(await screen.findByRole('button', { name: he.invitationSending.sendSms }))
    expect(await screen.findByRole('alert')).toHaveTextContent(he.invitationSending.sendError)
    expect(mocks.finish).not.toHaveBeenCalled()
    expect(mocks.replace).not.toHaveBeenCalled()
  })
})
