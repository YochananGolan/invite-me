import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe } from 'vitest-axe'
import { describe, expect, it, vi } from 'vitest'

import { EventTypeGrid } from './event-type-grid'
import { EVENT_TYPES, EVENT_TYPE_GRID_ORDER } from '@/domain/event-types'

describe('EventTypeGrid', () => {
  it('renders a focusable button for every event type with the label as its accessible name', () => {
    render(<EventTypeGrid onSelect={vi.fn()} />)

    // Iterate the canonical const so the test stays in sync with the domain.
    for (const eventType of EVENT_TYPES) {
      const button = screen.getByRole('button', { name: eventType })
      expect(button).toBeInTheDocument()
      // Accessible name equals the label exactly (image is decorative).
      expect(button).toHaveAccessibleName(eventType)
    }

    // All 10 types render as buttons (no extras, no missing).
    expect(screen.getAllByRole('button')).toHaveLength(EVENT_TYPES.length)
  })

  it('calls onSelect once with the correct legacy event_type value on click', async () => {
    const user = userEvent.setup()
    const onSelect = vi.fn()
    render(<EventTypeGrid onSelect={onSelect} />)

    const target = EVENT_TYPE_GRID_ORDER[0]
    await user.click(screen.getByRole('button', { name: target }))

    expect(onSelect).toHaveBeenCalledTimes(1)
    expect(onSelect).toHaveBeenCalledWith(target)
  })

  it('fires onSelect when the focused card is activated with Enter', async () => {
    const user = userEvent.setup()
    const onSelect = vi.fn()
    render(<EventTypeGrid onSelect={onSelect} />)

    const target = EVENT_TYPE_GRID_ORDER[2]
    screen.getByRole('button', { name: target }).focus()
    await user.keyboard('{Enter}')

    expect(onSelect).toHaveBeenCalledTimes(1)
    expect(onSelect).toHaveBeenCalledWith(target)
  })

  it('fires onSelect when the focused card is activated with Space', async () => {
    const user = userEvent.setup()
    const onSelect = vi.fn()
    render(<EventTypeGrid onSelect={onSelect} />)

    const target = EVENT_TYPE_GRID_ORDER[4]
    screen.getByRole('button', { name: target }).focus()
    await user.keyboard(' ')

    expect(onSelect).toHaveBeenCalledTimes(1)
    expect(onSelect).toHaveBeenCalledWith(target)
  })

  it('has no axe violations', async () => {
    const { container } = render(<EventTypeGrid onSelect={vi.fn()} />)

    expect(await axe(container)).toHaveNoViolations()
  })
})
