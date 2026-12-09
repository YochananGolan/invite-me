import * as React from 'react'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { Tabs } from './tabs'

const items = [
  { label: 'הרשמה', value: 'register' },
  { label: 'כניסה', value: 'signIn' },
]

function renderTabs(props: Partial<React.ComponentProps<typeof Tabs>> = {}) {
  return render(
    <Tabs
      tabs={items}
      defaultValue="register"
      ariaLabel="auth"
      renderContent={(value) => <div>panel-{value}</div>}
      {...props}
    />,
  )
}

describe('Tabs', () => {
  it('renders a tab per item and the active panel', () => {
    renderTabs()
    expect(screen.getByRole('tab', { name: 'הרשמה' })).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: 'כניסה' })).toBeInTheDocument()
    expect(screen.getByText('panel-register')).toBeInTheDocument()
  })

  it('switches the active tab and panel on click', async () => {
    const user = userEvent.setup()
    const onValueChange = vi.fn()
    renderTabs({ onValueChange })

    await user.click(screen.getByRole('tab', { name: 'כניסה' }))
    expect(onValueChange).toHaveBeenCalledWith('signIn')
  })

  it('applies the danger active color classes when activeColor="danger"', () => {
    renderTabs({ activeColor: 'danger' })
    const active = screen.getByRole('tab', { name: 'הרשמה' })
    expect(active.className).toContain('data-[state=active]:text-danger')
    expect(active.className).not.toContain('data-[state=active]:text-primary')
  })

  it('defaults to the primary active color', () => {
    renderTabs()
    const active = screen.getByRole('tab', { name: 'הרשמה' })
    expect(active.className).toContain('data-[state=active]:text-primary')
  })

  it('applies listClassName to the tab strip', () => {
    renderTabs({ listClassName: 'justify-end' })
    expect(screen.getByRole('tablist')).toHaveClass('justify-end')
  })
})
