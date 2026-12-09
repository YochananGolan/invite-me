import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe } from 'vitest-axe'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import {
  MobileBottomNav,
  MobileTabBar,
  MOBILE_TAB_ICONS,
  MOBILE_TAB_LABELS,
  type MobileTabBarItem,
} from './mobile-tab-bar'
import { APP_NAV_ITEMS, PUBLIC_NAV_ITEMS } from './nav-items'
import { he } from '@/i18n/he'

// usePathname drives MobileBottomNav's active-item computation; mock it per
// test so the active route is deterministic in jsdom.
const mockUsePathname = vi.fn<() => string | null>(() => '/')
vi.mock('next/navigation', () => ({
  usePathname: () => mockUsePathname(),
}))

beforeEach(() => {
  mockUsePathname.mockReturnValue('/')
})

// The five items in display order, matching both callers. Home is active so the
// static-mode active-state assertions have a target.
const items: MobileTabBarItem[] = [
  { label: MOBILE_TAB_LABELS.home, Icon: MOBILE_TAB_ICONS.home, href: '/', isActive: true },
  { label: MOBILE_TAB_LABELS.tools, Icon: MOBILE_TAB_ICONS.tools, href: '/' },
  { label: MOBILE_TAB_LABELS.pricing, Icon: MOBILE_TAB_ICONS.pricing, href: '/' },
  { label: MOBILE_TAB_LABELS.guide, Icon: MOBILE_TAB_ICONS.guide, href: '/' },
  { label: MOBILE_TAB_LABELS.contact, Icon: MOBILE_TAB_ICONS.contact, href: '/' },
]

const orderedLabels = [
  MOBILE_TAB_LABELS.home,
  MOBILE_TAB_LABELS.tools,
  MOBILE_TAB_LABELS.pricing,
  MOBILE_TAB_LABELS.guide,
  MOBILE_TAB_LABELS.contact,
]

describe('MobileTabBar', () => {
  it('renders all five labels in order', () => {
    render(
      <MobileTabBar
        items={items}
        mode="link"
        ariaLabel="ניווט ראשי"
        className="flex"
        itemClassName="flex"
      />,
    )

    const nav = screen.getByRole('navigation', { name: 'ניווט ראשי' })
    const rendered = within(nav)
      .getAllByText(new RegExp(orderedLabels.join('|')))
      .map((node) => node.textContent)
    expect(rendered).toEqual(orderedLabels)
  })

  it('link mode renders an anchor with href for every item', () => {
    render(
      <MobileTabBar
        items={items}
        mode="link"
        ariaLabel="ניווט ראשי"
        className="flex"
        itemClassName="flex"
      />,
    )

    const links = screen.getAllByRole('link')
    expect(links).toHaveLength(orderedLabels.length)
    for (const link of links) {
      expect(link).toHaveAttribute('href', '/')
    }
  })

  it('static mode renders no links', () => {
    render(
      <MobileTabBar
        items={items.map((item) => ({ ...item, href: undefined }))}
        mode="static"
        ariaLabel={MOBILE_TAB_LABELS.home}
        className="flex"
        itemClassName="flex"
      />,
    )

    expect(screen.queryAllByRole('link')).toHaveLength(0)
    expect(screen.getByText(MOBILE_TAB_LABELS.tools)).toBeInTheDocument()
  })

  it('marks the active item with aria-current="page"', () => {
    render(
      <MobileTabBar
        items={items}
        mode="link"
        ariaLabel="ניווט ראשי"
        className="flex"
        itemClassName="flex"
      />,
    )

    const activeLink = screen.getByRole('link', { name: MOBILE_TAB_LABELS.home })
    expect(activeLink).toHaveAttribute('aria-current', 'page')

    const inactiveLink = screen.getByRole('link', { name: MOBILE_TAB_LABELS.tools })
    expect(inactiveLink).not.toHaveAttribute('aria-current')
  })

  it('applies active vs inactive state classes', () => {
    render(
      <MobileTabBar
        items={items}
        mode="static"
        ariaLabel={MOBILE_TAB_LABELS.home}
        className="flex"
        itemClassName="base"
        activeItemClassName="text-danger"
        inactiveItemClassName="text-neutral-600"
      />,
    )

    expect(screen.getByText(MOBILE_TAB_LABELS.home).parentElement).toHaveClass(
      'base',
      'text-danger',
    )
    expect(screen.getByText(MOBILE_TAB_LABELS.tools).parentElement).toHaveClass(
      'base',
      'text-neutral-600',
    )
  })

  it('has no axe violations', async () => {
    const { container } = render(
      <MobileTabBar
        items={items}
        mode="link"
        ariaLabel="ניווט ראשי"
        className="flex"
        itemClassName="flex"
        labelClassName="text-sm"
      />,
    )

    expect(await axe(container)).toHaveNoViolations()
  })
})

describe('MobileBottomNav', () => {
  it('renders the public item set in order for variant="public"', () => {
    mockUsePathname.mockReturnValue('/')
    render(<MobileBottomNav variant="public" />)

    const nav = screen.getByRole('navigation', { name: he.header.mobileNavAriaLabel })
    const links = within(nav).getAllByRole('link')
    // The mobile bar renders mobileLabel when present (Figma 791-337 shortens
    // the guides tab to 'הדרכה'), else the desktop label.
    expect(links.map((link) => link.textContent)).toEqual(
      PUBLIC_NAV_ITEMS.map((item) => item.mobileLabel ?? item.label),
    )
  })

  it('renders the app item set in order for variant="app"', () => {
    mockUsePathname.mockReturnValue('/dashboard')
    render(<MobileBottomNav variant="app" />)

    const nav = screen.getByRole('navigation', { name: he.header.mobileNavAriaLabel })
    const links = within(nav).getAllByRole('link')
    expect(links.map((link) => link.textContent)).toEqual(
      APP_NAV_ITEMS.filter((item) => item.key !== 'more').map(
        (item) => item.mobileLabel ?? item.label,
      ),
    )
    expect(within(nav).getByRole('button', { name: he.header.nav.app.more })).toBeInTheDocument()
  })

  it('opens the remaining app sections and restores focus after Escape', async () => {
    const user = userEvent.setup()
    mockUsePathname.mockReturnValue('/dashboard')
    render(<MobileBottomNav variant="app" />)
    const trigger = screen.getByRole('button', { name: he.header.nav.app.more })
    await user.click(trigger)
    const dialog = screen.getByRole('dialog', { name: he.header.nav.app.more })
    expect(trigger).toHaveClass('text-danger')
    expect(screen.getByRole('link', { name: he.header.nav.app.dashboard })).not.toHaveAttribute(
      'aria-current',
    )
    expect(
      within(dialog)
        .getAllByRole('link')
        .map((link) => link.getAttribute('href')),
    ).toEqual(['/past-events', '/tutorials', '/help'])
    expect(await axe(dialog)).toHaveNoViolations()
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(trigger).toHaveFocus()
  })

  it('closes More when a destination is selected', async () => {
    const user = userEvent.setup()
    mockUsePathname.mockReturnValue('/past-events')
    render(<MobileBottomNav variant="app" />)
    await user.click(screen.getByRole('button', { name: he.header.nav.app.more }))
    const destination = screen.getByRole('link', { name: he.header.nav.app.pastEvents })
    expect(destination).toHaveAttribute('aria-current', 'page')
    await user.click(destination)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('renders the Figma 791-337 mobile guides label (הדרכה), not the desktop one', () => {
    mockUsePathname.mockReturnValue('/')
    render(<MobileBottomNav variant="public" />)

    const nav = screen.getByRole('navigation', { name: he.header.mobileNavAriaLabel })
    expect(within(nav).getByText(he.header.nav.guidesMobile)).toBeInTheDocument()
    expect(within(nav).queryByText(he.header.nav.guides)).not.toBeInTheDocument()
  })

  it('marks the active tab with aria-current and text-danger, inactive stay text-primary', () => {
    mockUsePathname.mockReturnValue('/prices')
    render(<MobileBottomNav variant="public" />)

    const active = screen.getByRole('link', { name: MOBILE_TAB_LABELS.pricing })
    expect(active).toHaveAttribute('aria-current', 'page')
    expect(active).toHaveClass('text-danger')

    const inactive = screen.getByRole('link', { name: MOBILE_TAB_LABELS.contact })
    expect(inactive).not.toHaveAttribute('aria-current')
    expect(inactive).toHaveClass('text-primary')
  })

  it('matches home only on the exact root path', () => {
    mockUsePathname.mockReturnValue('/')
    render(<MobileBottomNav variant="public" />)

    const home = screen.getByRole('link', { name: MOBILE_TAB_LABELS.home })
    expect(home).toHaveAttribute('aria-current', 'page')
    expect(home).toHaveClass('text-danger')
  })

  it('matches nested paths via startsWith (e.g. /guests/123)', () => {
    mockUsePathname.mockReturnValue('/guests/123')
    render(<MobileBottomNav variant="app" />)

    const guestsItem = APP_NAV_ITEMS.find((item) => item.key === 'guests')
    if (!guestsItem) throw new Error('guests nav item missing')
    const guests = screen.getByRole('link', { name: guestsItem.label })
    expect(guests).toHaveAttribute('aria-current', 'page')
    expect(guests).toHaveClass('text-danger')
  })

  it('has a no-selection default when no route matches', () => {
    mockUsePathname.mockReturnValue('/unknown-route')
    render(<MobileBottomNav variant="public" />)

    for (const link of screen.getAllByRole('link')) {
      expect(link).not.toHaveAttribute('aria-current')
      expect(link).toHaveClass('text-primary')
      expect(link).not.toHaveClass('text-danger')
    }
  })

  it('has no axe violations', async () => {
    mockUsePathname.mockReturnValue('/')
    const { container } = render(<MobileBottomNav variant="public" />)
    expect(await axe(container)).toHaveNoViolations()
  })
})
