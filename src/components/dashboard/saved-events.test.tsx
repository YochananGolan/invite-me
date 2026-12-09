import { render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import type { EventRow } from '@/services/events/event-row'
import { EventStatus } from '@/services/shared/contract-constants'
import { SavedEvents } from './saved-events'

const mocks = vi.hoisted(() => ({ listSavedGuestEvents: vi.fn() }))

vi.mock('@/services/auth/use-auth', () => ({
  useAuth: () => ({ status: 'signedIn' }),
}))
vi.mock('@/services/events/event-save-service', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/services/events/event-save-service')>()),
  listSavedGuestEvents: mocks.listSavedGuestEvents,
}))

const draft: EventRow = {
  id: 'saved-event-id',
  user_id: 'test-owner',
  event_type: 'חתונה',
  status: EventStatus.Draft,
  event_details: { progress_step: 3 },
  invitation_path: null,
  allowed_guests: null,
  selected_plan: null,
  created_at: '2026-10-15T12:42:04Z',
  messages_sent_count: 0,
  reminder_sent_at: null,
  additional_packages: 0,
  whatsapp_group_id: null,
  whatsapp_group_invite_link: null,
  whatsapp_group_name: null,
}

describe('SavedEvents', () => {
  beforeEach(() => mocks.listSavedGuestEvents.mockReset())

  it('lets a returning owner resume a persisted guest list by event id', async () => {
    mocks.listSavedGuestEvents.mockResolvedValue({ ok: true, data: [draft] })
    render(<SavedEvents />)

    const link = await screen.findByRole('link', { name: 'המשך הוספת אורחים' })
    expect(link).toHaveAttribute('href', '/create/guests?eventId=saved-event-id')
    expect(screen.getByText('חתונה')).toBeInTheDocument()
  })

  it('shows an empty state when there are no saved guest-stage events', async () => {
    mocks.listSavedGuestEvents.mockResolvedValue({
      ok: true,
      data: [],
    })
    render(<SavedEvents />)

    expect(await screen.findByText('אין אירועים שמורים להמשך.')).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'המשך הוספת אורחים' })).not.toBeInTheDocument()
  })

  it('resumes the package checkpoint without requiring a local browser draft', async () => {
    mocks.listSavedGuestEvents.mockResolvedValue({
      ok: true,
      data: [{ ...draft, event_details: { progress_step: 4 } }],
    })
    render(<SavedEvents />)
    expect(await screen.findByRole('link', { name: 'המשך יצירת האירוע' })).toHaveAttribute(
      'href',
      '/create/packages?eventId=saved-event-id',
    )
  })
})
