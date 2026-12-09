import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe } from 'vitest-axe'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { PublicMobileTopBar } from './public-mobile-top-bar'
import { ROUTES } from './nav-items'
import { he } from '@/i18n/he'

// usePathname drives the red page-title row; mock it per test so the active
// route (and therefore the title) is deterministic in jsdom.
const mockUsePathname = vi.fn<() => string | null>(() => ROUTES.home)
vi.mock('next/navigation', () => ({
  usePathname: () => mockUsePathname(),
}))

beforeEach(() => {
  mockUsePathname.mockReturnValue(ROUTES.home)
})

describe('PublicMobileTopBar', () => {
  it('renders a labelled login control (the mobile login entry point)', () => {
    render(<PublicMobileTopBar onLoginClick={vi.fn()} />)
    const login = screen.getByRole('button', { name: he.header.mobile.loginAriaLabel })
    expect(login).toBeInTheDocument()
  })

  it('opens the shared auth flow when the login icon is activated', async () => {
    const onLoginClick = vi.fn()
    const user = userEvent.setup()
    render(<PublicMobileTopBar onLoginClick={onLoginClick} />)

    await user.click(screen.getByRole('button', { name: he.header.mobile.loginAriaLabel }))
    expect(onLoginClick).toHaveBeenCalledTimes(1)
  })

  it('is keyboard-activatable (Enter/Space on the login button)', async () => {
    const onLoginClick = vi.fn()
    const user = userEvent.setup()
    render(<PublicMobileTopBar onLoginClick={onLoginClick} />)

    const login = screen.getByRole('button', { name: he.header.mobile.loginAriaLabel })
    login.focus()
    await user.keyboard('{Enter}')
    await user.keyboard(' ')
    expect(onLoginClick).toHaveBeenCalledTimes(2)
  })

  it('renders the shared slogan and Meet logo badge on marketing pages', () => {
    mockUsePathname.mockReturnValue(ROUTES.prices)
    render(<PublicMobileTopBar onLoginClick={vi.fn()} />)
    for (const line of he.header.mobile.slogan) {
      expect(screen.getByText(line)).toBeInTheDocument()
    }
    expect(screen.getByRole('img', { name: he.header.mobile.logoAriaLabel })).toBeInTheDocument()
  })

  it('is mobile-only (md:hidden) so the desktop top-nav still governs md+', () => {
    const { container } = render(<PublicMobileTopBar onLoginClick={vi.fn()} />)
    const header = container.querySelector('header')
    expect(header).not.toBeNull()
    expect(header).toHaveClass('md:hidden')
  })

  it('shows the mobile hero copy on the landing without a page-title row', () => {
    mockUsePathname.mockReturnValue(ROUTES.home)
    render(<PublicMobileTopBar onLoginClick={vi.fn()} />)
    expect(
      screen.getByRole('heading', { name: he.hero.mobileHeading.join(' ') }),
    ).toBeInTheDocument()
    expect(screen.queryByText(he.header.homeIconAriaLabel)).not.toBeInTheDocument()
  })

  it('shows the current page title in the red row on a marketing page', () => {
    mockUsePathname.mockReturnValue(ROUTES.prices)
    render(<PublicMobileTopBar onLoginClick={vi.fn()} />)

    const heading = screen.getByRole('heading', { name: he.header.nav.pricing })
    expect(heading).toHaveClass('text-danger')
  })

  it('has no axe violations', async () => {
    mockUsePathname.mockReturnValue(ROUTES.prices)
    const { container } = render(<PublicMobileTopBar onLoginClick={vi.fn()} />)
    expect(await axe(container)).toHaveNoViolations()
  })
})
