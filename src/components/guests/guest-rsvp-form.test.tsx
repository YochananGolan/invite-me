import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { GuestRsvpForm } from './guest-rsvp-form'
import { he } from '@/i18n/he'
import { makeGuest } from '@/test/fixtures/guest-list'
import type { GetGuestRsvpResponse } from '@/services/guests/guest-rsvp-response'

const t = he.rsvp
function data(guest: Partial<GetGuestRsvpResponse['guest']> = {}): GetGuestRsvpResponse {
  return {
    guest: { ...makeGuest('guest-test', { adults: 1 }), ...guest },
    eventDetails: {},
    invitationUrl: '',
  }
}

describe('RSVP form validation and editing', () => {
  it('adds allergy rows before notes while preserving the notes value', async () => {
    const user = userEvent.setup()
    render(
      <GuestRsvpForm
        data={data({ notes: 'Test notes' })}
        isSubmitting={false}
        onSubmit={vi.fn()}
      />,
    )
    const add = screen.getByRole('button', { name: t.addAllergy })
    const notesHeading = screen.getByRole('heading', { name: t.notes })
    expect(
      add.compareDocumentPosition(notesHeading) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy()
    const initialRows = screen.getAllByPlaceholderText(t.allergyPlaceholder).length
    await user.click(add)
    const rows = screen.getAllByPlaceholderText(t.allergyPlaceholder)
    expect(rows).toHaveLength(initialRows + 1)
    for (const row of rows) {
      expect(row.compareDocumentPosition(add) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    }
    expect(screen.getByRole('textbox', { name: t.notes })).toHaveValue('Test notes')
  })

  it('requires an allergy description, then accepts multiple allergies for one person in one row', async () => {
    const user = userEvent.setup()
    const submit = vi.fn().mockResolvedValue(undefined)
    render(
      <GuestRsvpForm data={data({ allergy_adults: 1 })} isSubmitting={false} onSubmit={submit} />,
    )
    await user.click(screen.getByRole('button', { name: t.submit }))
    expect(screen.getByRole('alert')).toHaveTextContent(
      t.validationErrors.allergyDescriptionRequired,
    )
    expect(submit).not.toHaveBeenCalled()
    await user.type(screen.getByPlaceholderText(t.allergyPlaceholder), 'Test nuts, milk')
    await user.click(screen.getByRole('button', { name: t.submit }))
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(submit).toHaveBeenCalledWith(
      expect.objectContaining({ adults: 1, allergy_adults: 1, allergy_note: 'Test nuts, milk' }),
    )
  })

  it('restores each saved allergy group and submits an edit without merging rows', async () => {
    const user = userEvent.setup()
    const submit = vi.fn().mockResolvedValue(undefined)
    render(
      <GuestRsvpForm
        data={data({
          adults: 2,
          allergy_adults: 2,
          allergy_note: 'Test nuts; Test milk',
          allergy_details: [
            { id: 'a', note: 'Test nuts', adults: 1, children: 0 },
            { id: 'b', note: 'Test milk', adults: 1, children: 0 },
          ],
        })}
        isSubmitting={false}
        onSubmit={submit}
      />,
    )
    const inputs = screen.getAllByPlaceholderText(t.allergyPlaceholder)
    expect(inputs).toHaveLength(2)
    expect(inputs[0]).toHaveValue('Test nuts')
    expect(inputs[1]).toHaveValue('Test milk')
    const second = screen.getByDisplayValue('Test milk')
    await user.clear(second)
    await user.type(second, 'Test eggs')
    await user.click(screen.getByRole('button', { name: t.submit }))
    expect(submit).toHaveBeenCalledWith(
      expect.objectContaining({
        allergy_adults: 2,
        allergy_note: 'Test nuts; Test eggs',
        allergy_details: [
          expect.objectContaining({ note: 'Test nuts', adults: 1 }),
          expect.objectContaining({ note: 'Test eggs', adults: 1 }),
        ],
      }),
    )
  })

  it.each([
    [{ adults: 0, children: 0 }, 'attendanceRequired'],
    [{ adults: 7, children: 4 }, 'attendanceExceeded'],
    [{ adults: 1, veg_children: 1 }, 'preferencesExceeded'],
    [{ adults: 1, allergy_adults: 2, allergy_note: 'Test' }, 'preferencesExceeded'],
  ] as const)('explains invalid attendance/preferences %j', async (guest, issue) => {
    const submit = vi.fn().mockResolvedValue(undefined)
    render(<GuestRsvpForm data={data(guest)} isSubmitting={false} onSubmit={submit} />)
    await userEvent.click(screen.getByRole('button', { name: t.submit }))
    expect(screen.getByRole('alert')).toHaveTextContent(t.validationErrors[issue])
    expect(submit).not.toHaveBeenCalled()
  })

  it('preserves a legacy combined note longer than the previous 500-character input limit', async () => {
    const note = 'x'.repeat(700)
    const submit = vi.fn().mockResolvedValue(undefined)
    render(
      <GuestRsvpForm
        data={data({ allergy_adults: 1, allergy_note: note })}
        isSubmitting={false}
        onSubmit={submit}
      />,
    )
    expect(screen.getByPlaceholderText(t.allergyPlaceholder)).toHaveValue(note)
    await userEvent.click(screen.getByRole('button', { name: t.submit }))
    expect(submit).toHaveBeenCalledWith(expect.objectContaining({ allergy_note: note }))
  })
})
