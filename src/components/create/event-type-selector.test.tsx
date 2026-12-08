import { render, screen } from '@testing-library/react'
import { axe } from 'vitest-axe'
import { describe, expect, it, vi } from 'vitest'

import { EventTypeSelector } from './event-type-selector'
import { he } from '@/i18n/he'

describe('EventTypeSelector', () => {
  it('shows the selected event type as the final words of the instruction', () => {
    render(<EventTypeSelector value="מסיבת אירוסין" onValueChange={vi.fn()} />)

    expect(screen.getByRole('heading', { name: he.templateSelection.heading })).toBeInTheDocument()
    expect(
      screen.getByRole('combobox', { name: he.templateSelection.selectorAriaLabel }),
    ).toHaveTextContent('למסיבת אירוסין')
  })

  it('has no axe violations in its closed state', async () => {
    const { container } = render(<EventTypeSelector value="חתונה" onValueChange={vi.fn()} />)

    expect(await axe(container)).toHaveNoViolations()
  })
})
