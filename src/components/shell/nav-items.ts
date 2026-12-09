import type * as React from 'react'

import { he } from '@/i18n/he'
import {
  IconContact,
  IconDashboard,
  IconEventDetails,
  IconGuests,
  IconGuide,
  IconHomeMobile,
  IconInvitationDesign,
  IconMore,
  IconPricing,
  IconTools,
  IconSidebarDashboard,
  IconSidebarGuests,
  IconSidebarEvent,
  IconSidebarDesign,
  IconSidebarPast,
  IconSidebarGuides,
  IconSidebarHelp,
} from '@/components/shell/nav-icons'

/**
 * nav-items — the single source of truth for the navigation system.
 *
 * One ROUTES map (no magic path strings anywhere else), one NavItem shape, and
 * two typed, RTL-ordered item arrays: PUBLIC_NAV_ITEMS (marketing) and
 * APP_NAV_ITEMS (protected app). Labels resolve from src/i18n/he.ts and icons
 * from shell/nav-icons.tsx, so the desktop top-nav and the mobile bottom-nav
 * render from the same config. Presentational config only — route adoption
 * lives in FEAT-002.
 */

/** Canonical application paths. The only place route strings are literal. */
export const ROUTES = {
  home: '/',
  create: '/create',
  createGuests: '/create/guests',
  prices: '/prices',
  contact: '/contact',
  blog: '/blog',
  managementTools: '/management-tools',
  guides: '/guides',
  appGuides: '/tutorials',
  dashboard: '/dashboard',
  guests: '/guests',
  eventDetails: '/event-details',
  invitationDesign: '/invitation-design',
  invitation: '/invitation',
  more: '/more',
  pastEvents: '/past-events',
  help: '/help',
} as const

export type RoutePath = (typeof ROUTES)[keyof typeof ROUTES]

/** A single navigation entry: a labeled, icon-bearing link to a route. */
export interface NavItem {
  /** Stable key for React lists and active matching. */
  key: string
  /** User-facing label (already localized via he.*). Desktop top-nav label. */
  label: string
  /**
   * Optional mobile-specific label. Figma can label the same tab differently on
   * the mobile bottom bar vs the desktop top-nav (e.g. guides: 'הדרכה' mobile /
   * 'סרטוני הדרכה' desktop). The mobile bar uses this when present, falling back
   * to `label`; the desktop top-nav always uses `label`.
   */
  mobileLabel?: string
  /** Target route from ROUTES. */
  href: RoutePath
  /** Line icon; accepts an optional className for sizing. */
  Icon: React.ComponentType<{ className?: string }>
  /** Optional aria-label when the icon stands alone as the link content. */
  iconAriaLabel?: string
}

/**
 * Public (marketing) navigation in Figma RTL display order:
 * home, management-tools, pricing, guides, contact.
 */
export const PUBLIC_NAV_ITEMS: readonly NavItem[] = [
  {
    key: 'home',
    label: he.header.homeIconAriaLabel,
    href: ROUTES.home,
    // Mobile-bar home uses the 791-337 home glyph; the desktop top-nav imports
    // IconHome (791-5077 variant) directly, so each surface gets its exact Figma shape.
    Icon: IconHomeMobile,
    iconAriaLabel: he.header.homeIconAriaLabel,
  },
  {
    key: 'managementTools',
    label: he.header.nav.managementTools,
    href: ROUTES.managementTools,
    Icon: IconTools,
  },
  { key: 'pricing', label: he.header.nav.pricing, href: ROUTES.prices, Icon: IconPricing },
  {
    key: 'guides',
    label: he.header.nav.guides,
    // Figma 791-337 shortens the guide tab to 'הדרכה' on mobile (single line).
    mobileLabel: he.header.nav.guidesMobile,
    href: ROUTES.guides,
    Icon: IconGuide,
  },
  { key: 'contact', label: he.header.nav.contact, href: ROUTES.contact, Icon: IconContact },
]

/**
 * App (protected) navigation in Figma RTL display order:
 * dashboard, guests, event-details, invitation-design, more.
 */
export const APP_NAV_ITEMS: readonly NavItem[] = [
  {
    key: 'dashboard',
    label: he.header.nav.app.dashboard,
    href: ROUTES.dashboard,
    Icon: IconDashboard,
  },
  { key: 'guests', label: he.header.nav.app.guests, href: ROUTES.guests, Icon: IconGuests },
  {
    key: 'eventDetails',
    label: he.header.nav.app.eventDetails,
    href: ROUTES.eventDetails,
    Icon: IconEventDetails,
  },
  {
    key: 'invitationDesign',
    label: he.header.nav.app.invitationDesign,
    href: ROUTES.invitation,
    Icon: IconInvitationDesign,
  },
  { key: 'more', label: he.header.nav.app.more, href: ROUTES.more, Icon: IconMore },
]

/**
 * Authenticated desktop RIGHT sidebar navigation (Figma 894-19496 "Desktop
 * Privet zone menu"), top→bottom order. Seven items, each icon-over-label.
 * Distinct from APP_NAV_ITEMS (the mobile app bottom bar, 791-461): the desktop
 * sidebar additionally surfaces past-events / guides / help, which the mobile
 * bar folds under 'עוד' (more). Icons are the real 894-19496 sidebar vectors.
 */
export const SIDEBAR_NAV_ITEMS: readonly NavItem[] = [
  {
    key: 'dashboard',
    label: he.header.nav.app.dashboard,
    href: ROUTES.dashboard,
    Icon: IconSidebarDashboard,
  },
  { key: 'guests', label: he.header.nav.app.guests, href: ROUTES.guests, Icon: IconSidebarGuests },
  {
    key: 'eventDetails',
    label: he.header.nav.app.eventDetails,
    href: ROUTES.eventDetails,
    Icon: IconSidebarEvent,
  },
  {
    key: 'invitationDesign',
    label: he.header.nav.app.invitationDesign,
    href: ROUTES.invitation,
    Icon: IconSidebarDesign,
  },
  {
    key: 'pastEvents',
    label: he.header.nav.app.pastEvents,
    href: ROUTES.pastEvents,
    Icon: IconSidebarPast,
  },
  {
    key: 'guides',
    label: he.header.nav.app.guides,
    href: ROUTES.appGuides,
    Icon: IconSidebarGuides,
  },
  { key: 'help', label: he.header.nav.app.help, href: ROUTES.help, Icon: IconSidebarHelp },
]
