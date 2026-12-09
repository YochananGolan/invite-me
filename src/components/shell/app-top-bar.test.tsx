import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe } from 'vitest-axe'
import { describe, expect, it, vi } from 'vitest'

import { AppTopBarView } from './app-top-bar'
import { he } from '@/i18n/he'

function expectBefore(first: Node, second: Node): void {
  expect(first.compareDocumentPosition(second) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
}

describe('AppTopBarView', () => {
  it('opens guest methods and dispatches the selected method instead of navigating', async () => {
    const onAddGuest = vi.fn()
    const user = userEvent.setup()
    render(<AppTopBarView title={he.dashboard.title} isDashboard onAddGuest={onAddGuest} />)
    await user.click(screen.getByRole('button', { name: he.appShell.inviteGuests }))
    await user.click(screen.getByRole('menuitem', { name: he.guestCreation.excel }))
    expect(onAddGuest).toHaveBeenCalledExactlyOnceWith('excel')
    expect(screen.queryByRole('menu')).not.toBeInTheDocument()
  })
  it('inherits LTR and keeps semantic DOM order for automatic mirroring', () => {
    const { container } = render(
      <div dir="ltr">
        <AppTopBarView title={he.appShell.previewTitle} />
      </div>,
    )

    const header = container.querySelector('header')
    expect(header).not.toBeNull()
    expect(header).not.toHaveAttribute('dir')
    expect(header?.closest('[dir]')).toHaveAttribute('dir', 'ltr')

    const heading = screen.getByRole('heading', { name: he.appShell.previewTitle })
    const actions = screen.getByRole('group', { name: he.appShell.topBarActionsAriaLabel })
    expectBefore(heading, actions)

    const counter = within(actions).getByText(`${he.appShell.remainingSends}: 0`, { exact: true })
    const invite = within(actions).getByRole('button', { name: he.appShell.inviteGuests })
    const logout = within(actions).getByRole('button', { name: he.appShell.logout })

    expectBefore(counter, invite)
    expectBefore(invite, logout)
  })

  it('invokes the supplied logout action', async () => {
    const onLogout = vi.fn()
    const user = userEvent.setup()
    render(<AppTopBarView title={he.appShell.previewTitle} onLogout={onLogout} />)

    await user.click(screen.getByRole('button', { name: he.appShell.logout }))
    expect(onLogout).toHaveBeenCalledTimes(1)
  })

  it('has no axe violations', async () => {
    const { container } = render(<AppTopBarView title={he.appShell.previewTitle} />)
    expect(await axe(container)).toHaveNoViolations()
  })
})
