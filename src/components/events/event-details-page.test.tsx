import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { makeEvent } from '@/test/fixtures/dashboard'
import { he } from '@/i18n/he'
import { EventDetailsContent } from './event-details-page'
const mocks = vi.hoisted(() => ({ save: vi.fn(), success: vi.fn(), error: vi.fn() }))
vi.mock('@/services/events/event-details-service', async (original) => ({
  ...(await original<typeof import('@/services/events/event-details-service')>()),
  saveEventDetails: mocks.save,
}))
vi.mock('@/hooks/use-toast', () => ({
  useToast: () => ({ success: mocks.success, error: mocks.error }),
}))
beforeEach(() => vi.resetAllMocks())
const event = makeEvent('event-test', '2099-01-01', {
  event_details: {
    brideName: 'Test Bride',
    groomName: 'Test Groom',
    date: '2099-01-01',
    tableCount: '10',
  },
})
const show = (): void => {
  render(<EventDetailsContent data={{ event, guests: [], isMock: false }} userId="test-owner" />)
}
// Button wraps its label in a span; resolve the text first without scanning every role in the form.
function buttonByLabel(label: string): HTMLButtonElement {
  const button = screen.getByText(label).closest('button')
  if (!button) throw new Error('Missing button: ' + label)
  return button
}

describe('EventDetailsContent', () => {
  it('restores saved values on cancel without saving', async () => {
    show()
    const bride = screen.getByLabelText(he.eventDetails.wedding.fields.brideName)
    fireEvent.change(bride, { target: { value: 'Changed' } })
    fireEvent.click(buttonByLabel(he.eventDetails.cancel))
    expect(bride).toHaveValue('Test Bride')
    expect(mocks.save).not.toHaveBeenCalled()
  })
  it('saves the edited details only on explicit submit', async () => {
    show()
    const bride = screen.getByLabelText(he.eventDetails.wedding.fields.brideName)
    fireEvent.change(bride, { target: { value: 'Updated' } })
    mocks.save.mockResolvedValue({
      ok: true,
      data: { ...event, event_details: { ...event.event_details, brideName: 'Updated' } },
    })
    fireEvent.click(buttonByLabel(he.savedEventDetails.save))
    await waitFor(() => expect(mocks.success).toHaveBeenCalledWith(he.savedEventDetails.saved))
    expect(mocks.save).toHaveBeenCalledWith(
      'test-owner',
      event.id,
      expect.objectContaining({ details: expect.objectContaining({ brideName: 'Updated' }) }),
    )
  })
  it('validates required names before invoking save', async () => {
    show()
    const bride = screen.getByLabelText(he.eventDetails.wedding.fields.brideName)
    fireEvent.change(bride, { target: { value: '' } })
    fireEvent.click(buttonByLabel(he.savedEventDetails.save))
    expect(bride).toHaveAttribute('aria-invalid', 'true')
    expect(mocks.save).not.toHaveBeenCalled()
  })
  it('keeps edits after a failed save', async () => {
    show()
    const bride = screen.getByLabelText(he.eventDetails.wedding.fields.brideName)
    fireEvent.change(bride, { target: { value: 'Retry Name' } })
    mocks.save.mockResolvedValue({ ok: false, error: { message: 'Test failure' } })
    fireEvent.click(buttonByLabel(he.savedEventDetails.save))
    await waitFor(() => expect(mocks.error).toHaveBeenCalled())
    expect(bride).toHaveValue('Retry Name')
  })
})

describe('legacy table count', () => {
  it('does not expose seating count while editing event details', () => {
    show()
    expect(
      screen.queryByLabelText(he.eventDetails.wedding.fields.tableCount),
    ).not.toBeInTheDocument()
  })
})
