'use client'

import * as React from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'

import { MobileMoreNavItem, MORE_NAV_ITEMS } from './mobile-more-nav-item'
import { cn } from '@/lib/utils'
import { he } from '@/i18n/he'
import {
  IconAuthContact,
  IconAuthGuide,
  IconAuthHome,
  IconAuthPricing,
  IconAuthTools,
} from '@/components/shell/nav-icons'
import { APP_NAV_ITEMS, PUBLIC_NAV_ITEMS, type NavItem } from '@/components/shell/nav-items'
import { resolveActiveNavKey } from '@/components/shell/use-active-nav-item'

/**
 * MobileTabBar — the single, shared fixed bottom tab bar used by BOTH the app
 * shell (`shell/app-shell.tsx`, navigating links) and the auth mobile frame
 * (`auth/auth-mobile-chrome.tsx`, static non-navigating spans).
 *
 * The two callers render DIFFERENTLY on purpose (link vs span, z-index,
 * `md:hidden`, label size, active state), so this component is parameterized to
 * reproduce each caller's EXACT current DOM/classes. "Visually identical" here
 * means identical to each caller's own prior output — NOT making the two bars
 * look the same as each other. See docs/responsive-foundation.md.
 */

/** A single bottom-bar item: an icon over a label, optionally active. */
export interface MobileTabBarItem {
  label: string
  Icon: React.ComponentType
  href?: string
  isActive?: boolean
}

type MobileTabBarMode = 'link' | 'static'

export interface MobileTabBarProps {
  items: MobileTabBarItem[]
  /** `link` renders `<Link href>` (app shell); `static` renders `<span>` (auth). */
  mode: MobileTabBarMode
  /** `aria-label` for the nav landmark. */
  ariaLabel: string
  /** Full class list for the `<nav>` wrapper (z-index / `md:hidden` differ per caller). */
  className: string
  /** Base per-item classes applied to every item (shared layout + any constant text size). */
  itemClassName: string
  /** Classes applied only to the ACTIVE item (e.g. `text-danger`). */
  activeItemClassName?: string
  /** Classes applied only to INACTIVE items (e.g. `text-neutral-600`). */
  inactiveItemClassName?: string
  /** Optional class for the label `<span>` (app shell uses `text-sm`; auth omits it). */
  labelClassName?: string
}

/**
 * Default label strings, centralized from `he.header.*` so the five tab labels
 * live in one typed place. The resolved strings are identical to the literals
 * both callers used before extraction:
 *   home=עמוד הבית, tools=כלי ניהול, pricing=מחירים, guide=הדרכה, contact=צרו קשר.
 * `guide` uses the literal 'הדרכה' (NOT he.header.nav.guides='סרטוני הדרכה') to
 * match BOTH files' prior output exactly.
 */
export const MOBILE_TAB_LABELS = {
  home: he.header.homeIconAriaLabel,
  tools: he.header.nav.managementTools,
  pricing: he.header.nav.pricing,
  guide: 'הדרכה',
  contact: he.header.nav.contact,
} as const

/**
 * The five tab icons for the AUTH frame bar, in display order. These use the
 * FROZEN hand-drawn auth-frame icons (not the real Figma nav icons) so the
 * approved auth-preview visuals are unchanged. The route-active product nav
 * bars (MobileBottomNav / DesktopTopNav) take the real Figma icons from
 * `nav-items.ts`, not this map.
 */
export const MOBILE_TAB_ICONS = {
  home: IconAuthHome,
  tools: IconAuthTools,
  pricing: IconAuthPricing,
  guide: IconAuthGuide,
  contact: IconAuthContact,
} as const

export function MobileTabBar({
  items,
  mode,
  ariaLabel,
  className,
  itemClassName,
  activeItemClassName,
  inactiveItemClassName,
  labelClassName,
}: MobileTabBarProps): React.JSX.Element {
  return (
    <nav aria-label={ariaLabel} className={className}>
      {items.map((item) => {
        // Append the active/inactive state class only when the caller supplies
        // one, so a caller with no active styling (app shell) keeps itemClassName
        // byte-identical.
        const stateClassName = item.isActive ? activeItemClassName : inactiveItemClassName
        const itemClasses = stateClassName ? `${itemClassName} ${stateClassName}` : itemClassName
        const label = labelClassName ? (
          <span className={labelClassName}>{item.label}</span>
        ) : (
          <span>{item.label}</span>
        )

        if (mode === 'link') {
          return (
            <Link
              key={item.label}
              href={item.href ?? '/'}
              aria-current={item.isActive ? 'page' : undefined}
              className={itemClasses}
            >
              <item.Icon />
              {label}
            </Link>
          )
        }

        return (
          <span
            key={item.label}
            aria-current={item.isActive ? 'page' : undefined}
            className={itemClasses}
          >
            <item.Icon />
            {label}
          </span>
        )
      })}
    </nav>
  )
}

/** Which navigation set a bar renders. */
export type NavVariant = 'public' | 'app'

const VARIANT_ITEMS: Record<NavVariant, readonly NavItem[]> = {
  public: PUBLIC_NAV_ITEMS,
  app: APP_NAV_ITEMS,
}

export interface MobileBottomNavProps {
  /** `public` renders PUBLIC_NAV_ITEMS; `app` renders APP_NAV_ITEMS. */
  variant: NavVariant
  activeKeyOverride?: string
  onMoreOpenChange?: (isOpen: boolean) => void
}

/**
 * MobileBottomNav — the single, route-active mobile bottom bar (Figma 791-337
 * public / 791-461 app).
 *
 * Variant-aware (public vs app item set), computes the active item from the
 * current pathname (exact or nested match; '/' only matches root), and falls
 * back to a no-selection default (no red, no underline) when nothing matches.
 * Figma geometry: white bar h-[49px] pt-[5px] px-[15px] with a 1px top rule,
 * tabs justify-between, each tab = ~18px icon over a 14px/17px label. Inactive
 * icon+label are #006EA4 (text-primary); the active tab is #C70700 (text-danger)
 * with a short 1px #C70700 underline bar pinned to the TOP of the bar above it.
 *
 * There is no login tab in the mobile bars (per Figma) — mobile login goes
 * through the overlay/desktop path (see nav-auth-launcher.tsx).
 */
export function MobileBottomNav({
  variant,
  activeKeyOverride,
  onMoreOpenChange,
}: MobileBottomNavProps): React.JSX.Element {
  const pathname = usePathname()
  const [isMoreOpen, setIsMoreOpen] = React.useState(false)
  const changeMoreOpen = React.useCallback(
    (open: boolean) => {
      setIsMoreOpen(open)
      onMoreOpenChange?.(open)
    },
    [onMoreOpenChange],
  )
  const items = VARIANT_ITEMS[variant]
  const activeKey = isMoreOpen
    ? 'more'
    : (activeKeyOverride ??
      resolveActiveNavKey(items, pathname) ??
      (variant === 'app' && resolveActiveNavKey(MORE_NAV_ITEMS, pathname) ? 'more' : undefined))

  return (
    <nav
      aria-label={he.header.mobileNavAriaLabel}
      className="fixed inset-x-0 bottom-0 z-30 flex h-[49px] items-stretch justify-between bg-white px-[15px] pt-[6px] md:hidden"
    >
      {items.map((item) => {
        const isActive = item.key === activeKey
        const className = cn(
          'relative flex shrink-0 flex-col items-center justify-start gap-[2px] pt-[6px] cursor-pointer',
          // An even tab width centers the 18px grid on whole CSS pixels.
          // Text's fractional intrinsic width otherwise softens its 1px strokes.
          variant === 'app' && item.key === 'dashboard' && 'w-[54px]',
          isActive ? 'text-danger' : 'text-primary',
        )
        const content = (
          <>
            {isActive && !isMoreOpen ? (
              <span
                aria-hidden="true"
                className={cn(
                  'absolute top-0 h-px bg-danger',
                  variant === 'public' ? 'w-[59px]' : 'w-full',
                )}
              />
            ) : null}
            <item.Icon className="h-[18px] w-auto" />
            <span className="whitespace-nowrap text-[14px] leading-[17px] max-[350px]:text-[12px]">
              {item.mobileLabel ?? item.label}
            </span>
          </>
        )
        return variant === 'app' && item.key === 'more' ? (
          <MobileMoreNavItem
            key={item.key}
            className={className}
            pathname={pathname}
            onOpenChange={changeMoreOpen}
          >
            {content}
          </MobileMoreNavItem>
        ) : (
          <Link
            key={item.key}
            href={item.href}
            aria-current={isActive ? 'page' : undefined}
            className={className}
          >
            {content}
          </Link>
        )
      })}
    </nav>
  )
}
