import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe } from 'vitest-axe'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { DesktopTopNav } from './desktop-top-nav'
import { PUBLIC_NAV_ITEMS, ROUTES } from './nav-items'
import { he } from '@/i18n/he'

// usePathname drives active-link styling; mock it per test.
const mockUsePathname = vi.fn<() => string | null>(() => '/')
vi.mock('next/navigation', () => ({
  usePathname: () => mockUsePathname(),
}))

beforeEach(() => {
  mockUsePathname.mockReturnValue('/')
})

// Non-home items appear as text links in the nav group (home is the icon link).
const linkItems = PUBLIC_NAV_ITEMS.filter((item) => item.href !== ROUTES.home)

describe('DesktopTopNav', () => {
  it('renders the shared branded logo', () => {
    render(<DesktopTopNav onLoginClick={vi.fn()} />)
    const logo = screen.getByRole('img', { name: he.footer.logoAlt })
    expect(logo).toBeInTheDocument()
  })

  it('renders a text link for every non-home public nav item', () => {
    render(<DesktopTopNav onLoginClick={vi.fn()} />)
    for (const item of linkItems) {
      expect(screen.getByRole('link', { name: item.label })).toBeInTheDocument()
    }
  })

  it('marks the active route with aria-current and text-danger; inactive stay text-primary', () => {
    mockUsePathname.mockReturnValue(ROUTES.prices)
    render(<DesktopTopNav onLoginClick={vi.fn()} />)

    const active = screen.getByRole('link', { name: he.header.nav.pricing })
    expect(active).toHaveAttribute('aria-current', 'page')
    expect(active).toHaveClass('text-danger')

    const inactive = screen.getByRole('link', { name: he.header.nav.contact })
    expect(inactive).not.toHaveAttribute('aria-current')
    expect(inactive).toHaveClass('text-primary')
  })

  it('invokes onLoginClick when the login pill is clicked', async () => {
    const onLoginClick = vi.fn()
    const user = userEvent.setup()
    render(<DesktopTopNav onLoginClick={onLoginClick} />)

    await user.click(screen.getByRole('button', { name: he.header.login }))
    expect(onLoginClick).toHaveBeenCalledTimes(1)
  })

  it('exposes a labeled home icon link', () => {
    render(<DesktopTopNav onLoginClick={vi.fn()} />)
    const home = screen.getByRole('link', { name: he.header.homeIconAriaLabel })
    expect(home).toHaveAttribute('href', ROUTES.home)
  })

  it('shows a breadcrumb with the current page label when a route is active', () => {
    mockUsePathname.mockReturnValue(ROUTES.contact)
    render(<DesktopTopNav onLoginClick={vi.fn()} />)

    expect(screen.getByText(he.header.breadcrumbHome)).toBeInTheDocument()
    // The current page label also appears in the breadcrumb (plus the nav link).
    expect(screen.getAllByText(he.header.nav.contact).length).toBeGreaterThanOrEqual(1)
  })

  it('has no axe violations', async () => {
    const { container } = render(<DesktopTopNav onLoginClick={vi.fn()} />)
    expect(await axe(container)).toHaveNoViolations()
  })
})
