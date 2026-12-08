import { fireEvent, render, screen } from '@testing-library/react'
import dayjs from 'dayjs'
import { describe, expect, it, vi } from 'vitest'

import { he } from '@/i18n/he'
import { EventDatePicker } from './event-date-picker'

describe('EventDatePicker', () => {
  it('opens outside the field container and returns the selected date', () => {
    const onValueChange = vi.fn()
    render(
      <EventDatePicker
        id="event-date"
        label={he.eventDetails.wedding.fields.date}
        value=""
        onValueChange={onValueChange}
      />,
    )

    fireEvent.click(screen.getByRole('button', { name: he.eventDetails.wedding.fields.date }))

    expect(
      screen.getByRole('dialog', { name: he.eventDetails.calendar.chooseDate }).parentElement,
    ).toBe(document.body)

    const selectedDate = screen
      .getAllByRole('button', { name: /^\d{4}-\d{2}-\d{2}$/ })
      .find((button) => !button.hasAttribute('disabled'))
    if (!selectedDate) throw new Error('Calendar has no selectable day')
    const selectedDateValue = selectedDate.getAttribute('aria-label')
    if (!selectedDateValue) throw new Error('Calendar day has no accessible date label')

    fireEvent.click(selectedDate)

    expect(onValueChange).toHaveBeenCalledWith(selectedDateValue)
    expect(
      screen.queryByRole('dialog', { name: he.eventDetails.calendar.chooseDate }),
    ).not.toBeInTheDocument()
  })

  it('disables dates before today', () => {
    render(
      <EventDatePicker
        id="event-date"
        label={he.eventDetails.wedding.fields.date}
        value=""
        onValueChange={vi.fn()}
      />,
    )

    fireEvent.click(screen.getByRole('button', { name: he.eventDetails.wedding.fields.date }))

    const yesterday = dayjs().subtract(1, 'day').format('YYYY-MM-DD')
    expect(screen.getByRole('button', { name: yesterday })).toBeDisabled()
  })
})
