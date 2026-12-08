import { useState } from 'react'
import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { EventDetailsDialog } from './event-details-dialog'
import { createEventDraft } from '@/domain/event-draft'
import { he } from '@/i18n/he'
import type { EventType } from '@/domain/event-types'

describe('EventDetailsDialog', () => {
  it('renders the wedding-specific fields and returns their edited draft', () => {
    const onSubmit = vi.fn()
    const draft = createEventDraft('חתונה', 'template-1')
    draft.details.tableCount = '5'
    draft.details.groomName = 'דניאל'

    function Host(): React.JSX.Element {
      const [currentDraft, setCurrentDraft] = useState(draft)
      return (
        <EventDetailsDialog
          draft={currentDraft}
          open
          onOpenChange={vi.fn()}
          onDraftChange={setCurrentDraft}
          onSubmit={onSubmit}
        />
      )
    }

    render(<Host />)

    expect(screen.getByRole('heading', { name: he.eventDetails.wedding.title })).toBeInTheDocument()
    expect(screen.getByLabelText(he.eventDetails.wedding.fields.date)).toBeInTheDocument()
    expect(
      screen.getByRole('combobox', { name: he.eventDetails.wedding.fields.time }),
    ).toHaveTextContent(he.eventDetails.wedding.fields.time)
    expect(
      screen.getByRole('combobox', { name: he.eventDetails.wedding.fields.chuppahTime }),
    ).toHaveTextContent(he.eventDetails.wedding.fields.chuppahTime)

    fireEvent.change(screen.getByLabelText(he.eventDetails.wedding.fields.brideName), {
      target: { value: 'מלכה' },
    })
    expect(screen.getByLabelText(he.eventDetails.wedding.fields.brideName)).toHaveValue('מלכה')

    fireEvent.click(screen.getByRole('button', { name: he.eventDetails.submit }))
    expect(onSubmit).toHaveBeenCalledWith({
      ...draft,
      details: { ...draft.details, brideName: 'מלכה' },
    })
  })

  it('renders the Hina fields without the wedding-only chuppah time', () => {
    const onSubmit = vi.fn()
    const draft = createEventDraft('חינה', 'template-2')
    draft.details.tableCount = '5'
    draft.details.groomName = 'דניאל'

    function Host(): React.JSX.Element {
      const [currentDraft, setCurrentDraft] = useState(draft)
      return (
        <EventDetailsDialog
          draft={currentDraft}
          open
          onOpenChange={vi.fn()}
          onDraftChange={setCurrentDraft}
          onSubmit={onSubmit}
        />
      )
    }

    render(<Host />)

    expect(screen.getByRole('heading', { name: he.eventDetails.hina.title })).toBeInTheDocument()
    expect(
      screen.getByRole('combobox', { name: he.eventDetails.wedding.fields.time }),
    ).toBeInTheDocument()
    expect(
      screen.queryByRole('combobox', { name: he.eventDetails.wedding.fields.chuppahTime }),
    ).not.toBeInTheDocument()

    fireEvent.change(screen.getByLabelText(he.eventDetails.wedding.fields.brideName), {
      target: { value: 'נועה' },
    })
    fireEvent.click(screen.getByRole('button', { name: he.eventDetails.submit }))

    expect(onSubmit).toHaveBeenCalledWith({
      ...draft,
      details: { ...draft.details, brideName: 'נועה' },
    })
  })

  it('renders engagement fields without parent names or chuppah time', () => {
    const draft = createEventDraft('מסיבת אירוסין', 'template-3')
    draft.details.tableCount = '5'

    render(
      <EventDetailsDialog
        draft={draft}
        open
        onOpenChange={vi.fn()}
        onDraftChange={vi.fn()}
        onSubmit={vi.fn()}
      />,
    )

    expect(
      screen.getByRole('heading', { name: he.eventDetails.engagement.title }),
    ).toBeInTheDocument()
    expect(screen.getByLabelText(he.eventDetails.wedding.fields.brideName)).toBeInTheDocument()
    expect(screen.getByLabelText(he.eventDetails.wedding.fields.groomName)).toBeInTheDocument()
    expect(
      screen.queryByLabelText(he.eventDetails.wedding.fields.brideParents),
    ).not.toBeInTheDocument()
    expect(
      screen.queryByLabelText(he.eventDetails.wedding.fields.groomParents),
    ).not.toBeInTheDocument()
    expect(
      screen.queryByRole('combobox', { name: he.eventDetails.wedding.fields.chuppahTime }),
    ).not.toBeInTheDocument()
  })

  it.each([
    {
      eventType: 'בר מצווה' as const,
      title: he.eventDetails.barMitzvah.title,
      childLabel: he.eventDetails.barMitzvah.childName,
    },
    {
      eventType: 'בת מצווה' as const,
      title: he.eventDetails.batMitzvah.title,
      childLabel: he.eventDetails.batMitzvah.childName,
    },
  ])(
    'renders the $eventType-specific child fields and shared venue fields',
    ({ eventType, title, childLabel }) => {
      const draft = createEventDraft(eventType, `template-${eventType}`)
      draft.details.tableCount = '5'

      render(
        <EventDetailsDialog
          draft={draft}
          open
          onOpenChange={vi.fn()}
          onDraftChange={vi.fn()}
          onSubmit={vi.fn()}
        />,
      )

      expect(screen.getByRole('heading', { name: title })).toBeInTheDocument()
      expect(screen.getByLabelText(childLabel)).toBeInTheDocument()
      expect(screen.getByLabelText(he.eventDetails.childCelebration.parents)).toBeInTheDocument()
      expect(screen.getByLabelText(he.eventDetails.wedding.fields.date)).toBeInTheDocument()
      expect(
        screen.getByRole('combobox', { name: he.eventDetails.wedding.fields.time }),
      ).toBeInTheDocument()
      expect(screen.getByLabelText(he.eventDetails.wedding.fields.hallAddress)).toBeInTheDocument()
    },
  )

  it.each([
    { eventType: 'ברית' as const, title: he.eventDetails.brit.title },
    { eventType: 'בריתה' as const, title: he.eventDetails.brita.title },
  ])('renders the $eventType parent and venue fields', ({ eventType, title }) => {
    const draft = createEventDraft(eventType, `template-${eventType}`)
    draft.details.tableCount = '5'

    render(
      <EventDetailsDialog
        draft={draft}
        open
        onOpenChange={vi.fn()}
        onDraftChange={vi.fn()}
        onSubmit={vi.fn()}
      />,
    )

    expect(screen.getByRole('heading', { name: title })).toBeInTheDocument()
    expect(screen.getByLabelText(he.eventDetails.babyCelebration.parents)).toBeInTheDocument()
    expect(screen.getByLabelText(he.eventDetails.wedding.fields.date)).toBeInTheDocument()
    expect(
      screen.getByRole('combobox', { name: he.eventDetails.wedding.fields.time }),
    ).toBeInTheDocument()
    expect(screen.getByLabelText(he.eventDetails.wedding.fields.hallAddress)).toBeInTheDocument()
    expect(screen.queryByLabelText(he.eventDetails.barMitzvah.childName)).not.toBeInTheDocument()
    expect(screen.queryByLabelText(he.eventDetails.batMitzvah.childName)).not.toBeInTheDocument()
  })

  it.each([
    {
      eventType: 'יום הולדת' as const,
      title: he.eventDetails.birthday.title,
      labels: [he.eventDetails.birthday.name, he.eventDetails.birthday.age],
    },
    {
      eventType: 'אירוע עסקי' as const,
      title: he.eventDetails.business.title,
      labels: [he.eventDetails.business.name, he.eventDetails.business.contact],
    },
    {
      eventType: 'הפרשת חלה' as const,
      title: he.eventDetails.challah.title,
      labels: [he.eventDetails.challah.hostName],
    },
  ])('renders the configured fields for $eventType', ({ eventType, title, labels }) => {
    const draft = createEventDraft(eventType, `template-${eventType}`)
    draft.details.tableCount = '5'

    render(
      <EventDetailsDialog
        draft={draft}
        open
        onOpenChange={vi.fn()}
        onDraftChange={vi.fn()}
        onSubmit={vi.fn()}
      />,
    )

    expect(screen.getByRole('heading', { name: title })).toBeInTheDocument()
    labels.forEach((label) => expect(screen.getByLabelText(label)).toBeInTheDocument())
    expect(screen.getByLabelText(he.eventDetails.wedding.fields.date)).toBeInTheDocument()
    expect(
      screen.getByRole('combobox', { name: he.eventDetails.wedding.fields.time }),
    ).toBeInTheDocument()
    expect(screen.getByLabelText(he.eventDetails.wedding.fields.hallAddress)).toBeInTheDocument()
  })
})

describe('minimal event details validation', () => {
  const cases: [EventType, number][] = [
    ['חתונה', 2],
    ['חינה', 2],
    ['מסיבת אירוסין', 2],
    ['בר מצווה', 1],
    ['בת מצווה', 1],
    ['ברית', 1],
    ['בריתה', 1],
    ['יום הולדת', 1],
    ['אירוע עסקי', 1],
    ['הפרשת חלה', 1],
  ]

  it.each(cases)(
    'validates principal names for %s and leaves other parents optional',
    (eventType, count) => {
      const draft = createEventDraft(eventType, 'validation-template')
      for (const field of [
        'brideName',
        'groomName',
        'boyName',
        'girlName',
        'birthdayName',
        'businessName',
        'hostName',
        'babyParents',
      ] as const) {
        draft.details[field] = '   '
      }
      const onSubmit = vi.fn()
      const props = { open: true, onOpenChange: vi.fn(), onDraftChange: vi.fn(), onSubmit }
      const { rerender } = render(<EventDetailsDialog {...props} draft={draft} />)
      expect(
        screen.queryByLabelText(he.eventDetails.wedding.fields.tableCount),
      ).not.toBeInTheDocument()
      expect(screen.queryByText(he.eventDetails.requiredField)).not.toBeInTheDocument()
      for (const input of screen.getAllByRole('textbox')) {
        expect(input).toHaveAttribute('maxlength', '255')
      }
      fireEvent.click(screen.getByRole('button', { name: he.eventDetails.submit }))
      expect(screen.queryAllByText(he.eventDetails.requiredField)).toHaveLength(count)
      expect(onSubmit).toHaveBeenCalledTimes(count ? 0 : 1)

      if (!count) return
      const validDraft = { ...draft, details: { ...draft.details } }
      validDraft.details.tableCount = '10'
      for (const field of [
        'brideName',
        'groomName',
        'boyName',
        'girlName',
        'birthdayName',
        'businessName',
        'hostName',
        'babyParents',
      ] as const) {
        validDraft.details[field] = 'אור Alex'
      }
      rerender(<EventDetailsDialog {...props} draft={validDraft} />)
      expect(screen.queryByText(he.eventDetails.requiredField)).not.toBeInTheDocument()
      fireEvent.click(screen.getByRole('button', { name: he.eventDetails.submit }))
      expect(onSubmit).toHaveBeenCalledWith(validDraft)
    },
  )
  it('does not block valid details because of a hidden legacy table count', () => {
    const draft = createEventDraft('חתונה', 'invalid-count')
    draft.details.brideName = 'Test'
    draft.details.groomName = 'Guest'
    draft.details.tableCount = '0'
    const onSubmit = vi.fn()
    render(
      <EventDetailsDialog
        draft={draft}
        open
        onOpenChange={vi.fn()}
        onDraftChange={vi.fn()}
        onSubmit={onSubmit}
      />,
    )
    fireEvent.click(screen.getByRole('button', { name: he.eventDetails.submit }))
    expect(onSubmit).toHaveBeenCalledWith(draft)
    expect(
      screen.queryByLabelText(he.eventDetails.wedding.fields.tableCount),
    ).not.toBeInTheDocument()
  })
})
