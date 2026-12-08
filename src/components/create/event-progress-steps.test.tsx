import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { EventProgressSteps } from './event-progress-steps'
import { he } from '@/i18n/he'

describe('EventProgressSteps', () => {
  it('marks invitation design as current and event type selection as complete', () => {
    const { container } = render(<EventProgressSteps currentStep={2} />)

    const progress = screen.getByRole('list', { name: he.templateSelection.progressAriaLabel })
    expect(progress).toBeInTheDocument()
    expect(screen.getByText(he.stepper.labels[1]).closest('li')).toHaveAttribute(
      'aria-current',
      'step',
    )
    expect(screen.getByText(he.stepper.labels[0]).closest('li')).not.toHaveAttribute('aria-current')

    const completedBadge = container.querySelector('.bg-success')
    if (!completedBadge) {
      throw new Error('Expected the completed-step badge to be rendered')
    }

    expect(completedBadge).toHaveClass('size-[30px]', 'p-0')
    expect(completedBadge).not.toHaveClass('min-w-[30px]')
  })
})
