import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { ReactNode } from 'react'

import { PackageSelectionPage } from './package-selection-page'
import { he } from '@/i18n/he'

const mocks = vi.hoisted(() => ({
  start: vi.fn(),
  status: vi.fn(),
  replace: vi.fn(),
  getSavedEvent: vi.fn(),
  listEventGuests: vi.fn(),
}))

const router = { replace: mocks.replace }
vi.mock('next/navigation', () => ({
  useRouter: () => router,
  useSearchParams: () => ({ get: () => 'test-event' }),
}))
vi.mock('./step-four-shell', () => ({
  StepFourShell: ({ children }: { children: ReactNode }) => <main>{children}</main>,
}))
vi.mock('@/services/events/event-save-service', () => ({ getSavedEvent: mocks.getSavedEvent }))
vi.mock('@/services/guests/guest-creation-service', () => ({
  listEventGuests: mocks.listEventGuests,
}))
vi.mock('@/services/payment/checkout-service', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/services/payment/checkout-service')>()),
  checkoutService: { start: mocks.start, status: mocks.status },
}))

beforeEach(() => {
  vi.clearAllMocks()
  mocks.getSavedEvent.mockResolvedValue({ ok: true, data: { id: 'test-event' } })
  mocks.listEventGuests.mockResolvedValue({ ok: true, data: [] })
  mocks.status.mockResolvedValue({ ok: true, data: { status: 'unpaid', planId: null } })
})

describe('PackageSelectionPage checkout wiring', () => {
  it('moves directly to sending after a mock selection without opening checkout', async () => {
    mocks.start.mockResolvedValue({ ok: true, data: { mode: 'mock' } })
    const user = userEvent.setup()
    render(<PackageSelectionPage />)
    const row = (await screen.findByText('50 הודעות')).closest('tr')
    if (!row) throw new Error('Missing package row')
    await user.click(within(row).getByRole('button', { name: he.invitationSending.choose }))
    expect(mocks.replace).toHaveBeenCalledWith('/create/send?eventId=test-event')
    expect(screen.queryByTitle(he.invitationSending.paymentTitle)).not.toBeInTheDocument()
  })
  it('uses the canonical plan ID and shows the existing unavailable message on failure', async () => {
    mocks.start.mockResolvedValue({ ok: false })
    const user = userEvent.setup()
    render(<PackageSelectionPage />)
    const row = (await screen.findByText('200 הודעות')).closest('tr')
    if (!row) throw new Error('Missing package row')
    await user.click(within(row).getByRole('button', { name: he.invitationSending.choose }))
    expect(mocks.start).toHaveBeenCalledExactlyOnceWith('test-event', 'standard', 'tranzila')
    expect(await screen.findByRole('alert')).toHaveTextContent(
      he.invitationSending.paymentUnavailable,
    )
  })

  it('blocks further choices while checkout is starting', async () => {
    mocks.start.mockReturnValue(new Promise(() => {}))
    const user = userEvent.setup()
    render(<PackageSelectionPage />)
    const row = (await screen.findByText('50 הודעות')).closest('tr')
    if (!row) throw new Error('Missing package row')
    await user.click(within(row).getByRole('button', { name: he.invitationSending.choose }))
    expect(mocks.start).toHaveBeenCalledExactlyOnceWith('test-event', 'basic', 'tranzila')
    for (const button of screen.getAllByRole('button', { name: he.invitationSending.choose })) {
      expect(button).toBeDisabled()
    }
  })
})
