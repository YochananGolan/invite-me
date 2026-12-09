import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { he } from '@/i18n/he'
import { WhatsAppImportPanel } from './whatsapp-import-panel'
const mocks = vi.hoisted(() => ({ manage: vi.fn() }))
vi.mock('@/services/guests/whatsapp-import-service', () => ({ manageWhatsAppImport: mocks.manage }))
const t = he.whatsappImport
const connectUrl = 'https://wa.me/972500000000'
describe('WhatsApp import panel', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    mocks.manage.mockResolvedValue({ ok: true, data: { activeSessions: 1, connectUrl } })
  })
  afterEach(() => vi.useRealTimers())
  it('prepares the link on opening and refreshes guests on return without an extra check button', async () => {
    const refresh = vi.fn().mockResolvedValue(true)
    render(<WhatsAppImportPanel eventId="event-test" onClose={vi.fn()} onRefresh={refresh} />)
    expect(await screen.findByRole('link', { name: t.open })).toHaveAttribute('href', connectUrl)
    expect(mocks.manage).toHaveBeenCalledExactlyOnceWith('event-test', 'connect')
    expect(screen.queryByRole('button', { name: t.check })).not.toBeInTheDocument()
    fireEvent(window, new Event('focus'))
    await waitFor(() => expect(refresh).toHaveBeenCalledOnce())
    expect(mocks.manage).toHaveBeenLastCalledWith('event-test', 'status')
  })
  it('does not apply an old event response after switching events', async () => {
    let resolve: (value: unknown) => void = () => {}
    mocks.manage.mockImplementation((event: string) =>
      event === 'event-a'
        ? new Promise((done) => {
            resolve = done
          })
        : new Promise(() => {}),
    )
    const { rerender } = render(<WhatsAppImportPanel eventId="event-a" onClose={vi.fn()} />)
    await waitFor(() => expect(mocks.manage).toHaveBeenCalledWith('event-a', 'connect'))
    rerender(<WhatsAppImportPanel eventId="event-b" onClose={vi.fn()} />)
    await act(async () => resolve({ ok: true, data: { activeSessions: 1, connectUrl } }))
    expect(screen.queryByRole('link')).not.toBeInTheDocument()
  })
  it('allows retry after a failed connection without a success link', async () => {
    mocks.manage.mockResolvedValueOnce({ ok: false, error: { kind: 'network' } })
    render(<WhatsAppImportPanel eventId="event-test" onClose={vi.fn()} />)
    expect(await screen.findByText(t.error)).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: t.retry }))
    expect(await screen.findByRole('link', { name: t.open })).toHaveAttribute('href', connectUrl)
  })
  it('renews the binding after 24 hours instead of expiring a CONNECT token', async () => {
    vi.useFakeTimers()
    render(<WhatsAppImportPanel eventId="event-test" onClose={vi.fn()} />)
    await act(async () => vi.advanceTimersByTimeAsync(0))
    expect(screen.getByRole('link')).toBeInTheDocument()
    await act(async () => vi.advanceTimersByTimeAsync(86_400_001))
    expect(mocks.manage).toHaveBeenCalledTimes(2)
    expect(screen.getByRole('link')).toHaveAttribute('href', connectUrl)
  })
  it('requires phone verification before exposing a WhatsApp link', async () => {
    mocks.manage.mockResolvedValue({ ok: true, data: { activeSessions: 0, requiresPhone: true } })
    render(<WhatsAppImportPanel eventId="event-test" onClose={vi.fn()} />)
    expect(await screen.findByRole('dialog', { name: t.verifyPhoneTitle })).toBeInTheDocument()
    expect(screen.getByLabelText(t.phoneField)).toBeInTheDocument()
    expect(screen.queryByRole('link')).not.toBeInTheDocument()
  })
})
