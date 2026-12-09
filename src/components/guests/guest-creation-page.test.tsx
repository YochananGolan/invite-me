import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { he } from '@/i18n/he'
import { GuestCreationPage } from './guest-creation-page'

const mocks = vi.hoisted(() => ({
  active: vi.fn(),
  authUser: { id: 'test-owner' },
  getSavedEvent: vi.fn(),
  advanceToPackages: vi.fn(),
  push: vi.fn(),
  listEventGuests: vi.fn(),
  addEventGuest: vi.fn(),
  removeEventGuest: vi.fn(),
  success: vi.fn(),
  error: vi.fn(),
}))

vi.mock('@/services/events/active-event-service', () => ({
  getCurrentEvent: mocks.active,
  ACTIVE_EVENT_REDIRECT: '/dashboard?notice=active-event',
}))

const router = { push: mocks.push, replace: vi.fn(), refresh: vi.fn() }
vi.mock('next/navigation', () => ({
  usePathname: () => '/create/guests',
  useSearchParams: () => ({ get: () => 'saved-event-id' }),
  useRouter: () => router,
}))
vi.mock('@/services/auth/use-auth', () => ({
  useAuth: () => ({ status: 'signedIn', user: mocks.authUser }),
}))
vi.mock('@/services/events/event-save-service', () => ({
  getSavedEvent: mocks.getSavedEvent,
  readCreatedEventId: () => null,
  clearCreatedEventId: vi.fn(),
  saveCurrentEvent: vi.fn(),
  advanceToPackages: mocks.advanceToPackages,
}))
vi.mock('@/services/guests/guest-creation-service', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/services/guests/guest-creation-service')>()),
  listEventGuests: mocks.listEventGuests,
  addEventGuest: mocks.addEventGuest,
  removeEventGuest: mocks.removeEventGuest,
  isValidGuestInput: () => true,
}))
vi.mock('@/hooks/use-toast', () => ({
  useToast: () => ({ success: mocks.success, error: mocks.error, toasts: [], dismiss: vi.fn() }),
}))
vi.mock('@/components/shell/public-nav', () => ({ PublicNav: () => null }))
vi.mock('@/components/shell/mobile-tab-bar', () => ({ MobileBottomNav: () => null }))
vi.mock('@/components/create/event-progress-steps', () => ({ EventProgressSteps: () => null }))
vi.mock('@/components/base/drawer', () => ({
  Drawer: ({ open, children }: { open: boolean; children: React.ReactNode }) =>
    open ? <div>{children}</div> : null,
}))

describe('GuestCreationPage add menu', () => {
  it('persists the package checkpoint before continuing', async () => {
    mocks.advanceToPackages.mockResolvedValue({ ok: true })
    render(<GuestCreationPage />)
    const buttons = await screen.findAllByRole('button', { name: he.guestCreation.continue })
    const button = buttons[0]
    if (!button) throw new Error('Continue button missing')
    fireEvent.click(button)
    await waitFor(() =>
      expect(mocks.push).toHaveBeenCalledWith('/create/packages?eventId=saved-event-id'),
    )
    expect(mocks.advanceToPackages).toHaveBeenCalledWith('saved-event-id')
  })
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.active.mockResolvedValue({ ok: true, data: null })
    mocks.getSavedEvent.mockResolvedValue({ ok: true, data: { id: 'saved-event-id' } })
    mocks.listEventGuests.mockResolvedValue({
      ok: true,
      data: [
        {
          id: 'guest-id',
          first_name: 'Test',
          last_name: 'Guest',
          phone: '0501234567',
          table_number: '1',
        },
      ],
    })
  })

  it('closes when the owner clicks outside or presses Escape', async () => {
    render(<GuestCreationPage />)

    const toggle = await screen.findByRole('button', { name: he.guestCreation.actions })
    fireEvent.click(toggle)
    expect(toggle).toHaveAttribute('aria-expanded', 'true')
    fireEvent.pointerDown(document.body)
    expect(toggle).toHaveAttribute('aria-expanded', 'false')

    fireEvent.click(toggle)
    expect(toggle).toHaveAttribute('aria-expanded', 'true')
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(toggle).toHaveAttribute('aria-expanded', 'false')
  })

  it('confirms a successful manual addition after saving it', async () => {
    mocks.listEventGuests.mockResolvedValue({ ok: true, data: [] })
    let finishAddition: (result: {
      ok: true
      data: {
        id: string
        first_name: string
        last_name: string
        phone: string
        table_number: string
      }
    }) => void = () => {}
    mocks.addEventGuest.mockReturnValue(
      new Promise((resolve) => {
        finishAddition = resolve
      }),
    )
    render(<GuestCreationPage />)

    fireEvent.click(await screen.findByRole('button', { name: he.guestCreation.manual }))
    fireEvent.change(screen.getByLabelText(he.guestCreation.name), {
      target: { value: 'Test Guest' },
    })
    fireEvent.change(screen.getByLabelText(he.guestCreation.phone), {
      target: { value: '0501234567' },
    })
    const addButton = screen.getByRole('button', { name: he.guestCreation.add })
    fireEvent.click(addButton)

    expect(addButton).toBeDisabled()
    expect(addButton).toHaveAttribute('aria-busy', 'true')
    finishAddition({
      ok: true,
      data: {
        id: 'new-guest',
        first_name: 'Test',
        last_name: 'Guest',
        phone: '0501234567',
        table_number: '1',
      },
    })

    await waitFor(() => expect(mocks.success).toHaveBeenCalledWith(he.guestCreation.addSuccess))
    expect(mocks.addEventGuest).toHaveBeenCalledWith('saved-event-id', {
      fullName: 'Test Guest',
      phone: '0501234567',
      tableNumber: '',
    })
  })

  it('dismisses deletion with Escape without removing the guest', async () => {
    render(<GuestCreationPage />)
    const controls = await screen.findAllByRole('button', {
      name: he.guestCreation.remove + ': Test Guest',
    })
    const trigger = controls[0]
    if (!trigger) throw new Error('Delete control is missing')
    fireEvent.click(trigger)
    expect(screen.getByRole('alertdialog', { name: he.guestDeletion.title })).toBeVisible()
    fireEvent.keyDown(screen.getByRole('button', { name: he.guestDeletion.cancel }), {
      key: 'Escape',
    })
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument())
    expect(mocks.removeEventGuest).not.toHaveBeenCalled()
    expect(
      screen.getAllByRole('button', { name: he.guestCreation.remove + ': Test Guest' }),
    ).toHaveLength(2)
  })

  it('keeps a guest visible and reports failure when deletion fails', async () => {
    mocks.removeEventGuest.mockResolvedValue({ ok: false, error: { message: 'Failed' } })
    render(<GuestCreationPage />)

    const deleteButtons = await screen.findAllByRole('button', {
      name: he.guestCreation.remove + ': Test Guest',
    })
    const deleteButton = deleteButtons[0]
    if (!deleteButton) throw new Error('Delete control is missing')
    fireEvent.click(deleteButton)
    expect(mocks.removeEventGuest).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: he.guestDeletion.confirm }))
    await waitFor(() => expect(mocks.error).toHaveBeenCalledWith(he.guestCreation.removeError))
    expect(screen.getByRole('alertdialog')).toBeVisible()
    expect(
      screen.getAllByRole('button', {
        name: he.guestCreation.remove + ': Test Guest',
        hidden: true,
      }),
    ).toHaveLength(2)
  })

  it('keeps the guest visible and disables deletion while the request is pending', async () => {
    let finishDeletion: (result: { ok: true; data: null }) => void = () => {}
    mocks.removeEventGuest.mockReturnValue(
      new Promise((resolve) => {
        finishDeletion = resolve
      }),
    )
    render(<GuestCreationPage />)

    const deleteButtons = await screen.findAllByRole('button', {
      name: he.guestCreation.remove + ': Test Guest',
    })
    const deleteButton = deleteButtons[0]
    if (!deleteButton) throw new Error('Delete control is missing')
    fireEvent.click(deleteButton)
    fireEvent.click(screen.getByRole('button', { name: he.guestDeletion.confirm }))
    expect(deleteButton).toBeDisabled()
    expect(deleteButton).toHaveAttribute('aria-busy', 'true')
    expect(screen.getAllByText('Test Guest')).toHaveLength(3)

    finishDeletion({ ok: true, data: null })
    await waitFor(() => expect(mocks.success).toHaveBeenCalledWith(he.guestCreation.removeSuccess))
    expect(screen.queryAllByText('Test Guest')).toHaveLength(0)
  })
})
