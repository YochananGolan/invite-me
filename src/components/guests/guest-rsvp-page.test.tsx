import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { he } from '@/i18n/he'
import { makeGuest } from '@/test/fixtures/guest-list'
import { GuestRsvpPage } from './guest-rsvp-page'

const mocks = vi.hoisted(() => ({ get: vi.fn(), submit: vi.fn() }))
vi.mock('@/services/guests/guest-service', () => ({
  guestService: { getRsvp: mocks.get, submitRsvp: mocks.submit },
}))
const data = {
  guest: makeGuest('guest-test', { first_name: 'Test', adults: 1, table_number: '22' }),
  eventDetails: {
    title: 'Test event',
    date: '2099-01-15',
    time: '19:30',
    hallAddress: 'Test Hall',
  },
  invitationUrl: '/legacy.jpg',
  invitationPreview: { url: '/new-preview.jpg', width: 600, height: 850, mimeType: 'image/jpeg' },
}
beforeEach(() => {
  vi.resetAllMocks()
  mocks.get.mockResolvedValue({ ok: true, data })
  mocks.submit.mockResolvedValue({
    ok: true,
    data: { success: true, data: { id: 'guest-test', status: 'approved' } },
  })
})

describe('public RSVP', () => {
  it('does not repeat event information beneath the rendered invitation', async () => {
    render(<GuestRsvpPage eventId="event-test" guestId="guest-test" />)
    await screen.findByRole('img', { name: he.rsvp.invitationAlt })
    expect(screen.queryByText('Test event')).not.toBeInTheDocument()
    expect(screen.queryByText('15.01.2099')).not.toBeInTheDocument()
    expect(screen.queryByText('Test Hall')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: he.rsvp.attending })).toBeEnabled()
    expect(screen.getByRole('button', { name: he.rsvp.notAttending })).toBeEnabled()
  })
  it('retains readable event details when there is no invitation image', async () => {
    mocks.get.mockResolvedValue({
      ok: true,
      data: { ...data, invitationUrl: '', invitationPreview: undefined },
    })
    render(<GuestRsvpPage eventId="event-test" guestId="guest-test" />)
    expect(await screen.findByText('Test event')).toBeVisible()
    expect(screen.getByText('15.01.2099')).toBeVisible()
    expect(screen.queryByRole('img', { name: he.rsvp.invitationAlt })).not.toBeInTheDocument()
  })
  it('shows a localized server validation error while retaining editable details', async () => {
    const user = userEvent.setup()
    mocks.submit.mockResolvedValue({
      ok: false,
      error: { kind: 'http', status: 400, code: 'allergyDescriptionRequired' },
    })
    render(<GuestRsvpPage eventId="event-test" guestId="guest-test" />)
    await user.click(await screen.findByRole('button', { name: he.rsvp.attending }))
    await user.click(screen.getByRole('button', { name: he.rsvp.submit }))
    expect(await screen.findByRole('alert')).toHaveTextContent(
      he.rsvp.validationErrors.allergyDescriptionRequired,
    )
    expect(screen.getByRole('button', { name: he.rsvp.submit })).toBeEnabled()
    expect(screen.getByRole('spinbutton', { name: he.rsvp.adults })).toHaveValue(1)
  })
  it('submits one attendee with overlapping requirements and hides map links on the invitation', async () => {
    const user = userEvent.setup()
    mocks.get.mockResolvedValue({
      ok: true,
      data: {
        ...data,
        guest: {
          ...data.guest,
          adults: 1,
          children: 0,
          celiac_adults: 1,
          allergy_adults: 1,
          allergy_note: 'Test allergy',
        },
      },
    })
    render(<GuestRsvpPage eventId="event-test" guestId="guest-test" />)
    await screen.findByRole('button', { name: he.rsvp.attending })
    expect(screen.getByText(he.rsvp.maps)).not.toBeVisible()
    expect(screen.getByText(he.rsvp.waze)).not.toBeVisible()
    expect(screen.getByText(he.rsvp.calendar)).not.toBeVisible()
    await user.click(screen.getByRole('button', { name: he.rsvp.attending }))
    await user.click(screen.getByRole('button', { name: he.rsvp.submit }))
    await screen.findByText(he.rsvp.saved)
    expect(mocks.submit).toHaveBeenCalledWith(
      expect.objectContaining({ adults: 1, children: 0, celiac_adults: 1, allergy_adults: 1 }),
    )
  })
  it('prefers the saved preview and completes attendance without authentication or messaging', async () => {
    const user = userEvent.setup()
    render(<GuestRsvpPage eventId="event-test" guestId="guest-test" />)
    expect(await screen.findByRole('img', { name: he.rsvp.invitationAlt })).toHaveAttribute(
      'src',
      '/new-preview.jpg',
    )
    await user.click(screen.getByRole('button', { name: he.rsvp.attending }))
    expect(screen.getByRole('spinbutton', { name: he.rsvp.adults })).toHaveValue(1)
    expect(screen.queryByRole('button', { name: he.rsvp.attending })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: he.rsvp.notAttending })).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: he.rsvp.submit }))
    await screen.findByText(he.rsvp.saved)
    expect(screen.getByText(/22/)).toBeInTheDocument()
    expect(mocks.submit).toHaveBeenCalledTimes(1)
    expect(mocks.submit).toHaveBeenCalledWith(
      expect.objectContaining({
        eventId: 'event-test',
        guestId: 'guest-test',
        status: 'approved',
        adults: 1,
      }),
    )
    expect(screen.getByText(he.rsvp.calendar)).not.toBeVisible()
    expect(screen.getByText(he.rsvp.edit)).not.toBeVisible()
    expect(screen.getByText(he.rsvp.maps)).not.toBeVisible()
    expect(screen.getByText(he.rsvp.waze)).not.toBeVisible()
    expect(screen.getByText(he.rsvp.calendar)).toHaveAttribute(
      'href',
      expect.stringContaining('calendar.google.com'),
    )
  })
  it('retains entered counts after save failure and permits retry', async () => {
    const user = userEvent.setup()
    mocks.submit.mockResolvedValueOnce({ ok: false, error: { kind: 'network' } })
    render(<GuestRsvpPage eventId="event-test" guestId="guest-test" />)
    await user.click(await screen.findByRole('button', { name: he.rsvp.attending }))
    await user.click(screen.getByRole('button', { name: `${he.rsvp.increase}: ${he.rsvp.adults}` }))
    await user.click(screen.getByRole('button', { name: he.rsvp.submit }))
    expect(await screen.findByRole('alert')).toHaveTextContent(he.rsvp.saveError)
    expect(screen.getByRole('spinbutton', { name: he.rsvp.adults })).toHaveValue(2)
    await user.click(screen.getByRole('button', { name: he.rsvp.submit }))
    await screen.findByText(he.rsvp.saved)
  })
  it('clears all counts on refusal and falls back to the legacy image', async () => {
    const user = userEvent.setup()
    mocks.get.mockResolvedValue({ ok: true, data: { ...data, invitationPreview: undefined } })
    mocks.submit.mockResolvedValue({
      ok: true,
      data: { success: true, data: { id: 'guest-test', status: 'rejected' } },
    })
    render(<GuestRsvpPage eventId="event-test" guestId="guest-test" />)
    expect(await screen.findByRole('img', { name: he.rsvp.invitationAlt })).toHaveAttribute(
      'src',
      '/legacy.jpg',
    )
    await user.click(screen.getByRole('button', { name: he.rsvp.notAttending }))
    await screen.findByText(he.rsvp.rejected)
    expect(mocks.submit).toHaveBeenCalledWith(
      expect.objectContaining({
        status: 'rejected',
        adults: 0,
        allergy_adults: 0,
        allergy_note: '',
      }),
    )
  })
  it('handles an unavailable link and retries loading', async () => {
    const user = userEvent.setup()
    mocks.get.mockResolvedValueOnce({ ok: false, error: { status: 404 } })
    render(<GuestRsvpPage eventId="event-test" guestId="guest-test" />)
    expect(await screen.findByRole('alert')).toHaveTextContent(he.rsvp.invalidLink)
    await user.click(screen.getByRole('button', { name: he.rsvp.retry }))
    await waitFor(() => expect(mocks.get).toHaveBeenCalledTimes(2))
    await screen.findByRole('button', { name: he.rsvp.attending })
  })
})
