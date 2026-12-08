import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { EventTypeGridClient } from './event-type-grid-client'

const push = vi.fn()

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push }),
}))

describe('EventTypeGridClient', () => {
  beforeEach(() => push.mockReset())

  it('carries the selected canonical event type to the template page', async () => {
    const user = userEvent.setup()
    render(<EventTypeGridClient />)

    await user.click(screen.getByRole('button', { name: 'מסיבת אירוסין' }))

    expect(push).toHaveBeenCalledWith(`/create?type=${encodeURIComponent('מסיבת אירוסין')}`)
  })
})
