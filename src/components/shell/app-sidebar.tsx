'use client'

import * as React from 'react'
import { BrandLogo } from '@/components/base/brand-logo'
import Link from 'next/link'
import { usePathname } from 'next/navigation'

import { he } from '@/i18n/he'
import { SIDEBAR_NAV_ITEMS } from '@/components/shell/nav-items'
import { resolveActiveNavKey } from '@/components/shell/use-active-nav-item'

/**
 * AppSidebar — the authenticated desktop RIGHT vertical navigation
 * (Figma 894-19496 "Desktop Privet zone menu").
 *
 * 75px fixed-width bar pinned to the right edge (RTL), full height, translucent
 * `#EEECEC`/0.25 fill with a left `#E0E0E0` border. The Meet logo (dashed-circle)
 * sits at the top, then seven icon-over-label items. The active item is
 * #C70700 with a red left-edge accent; inactive items are #006EA4. Color is
 * driven by the parent so the currentColor icons flip with the text.
 *
 * Desktop-only (md+): the mobile authenticated shell uses the app-variant
 * bottom nav instead, so this is hidden below md.
 */
export function AppSidebar(): React.JSX.Element {
  const pathname = usePathname()
  const activeKey = resolveActiveNavKey(SIDEBAR_NAV_ITEMS, pathname)

  return (
    <nav
      aria-label={he.appShell.sidebarNavAriaLabel}
      dir="rtl"
      className="fixed inset-y-0 right-0 z-30 hidden w-[75px] flex-col items-center border-l border-neutral-300 bg-[rgba(238,236,236,0.25)] md:flex"
    >
      {/* Meet logo (dashed circle) at the top of the sidebar. */}
      <div className="flex w-full items-center justify-center py-[5px]">
        <BrandLogo size={60} ariaLabel={he.appShell.logoAriaLabel} />
      </div>

      <ul className="flex w-full flex-col items-center gap-[10px]">
        {SIDEBAR_NAV_ITEMS.map((item) => {
          const isActive = item.key === activeKey
          const Icon = item.Icon
          return (
            <li key={item.key} className="w-full">
              <Link
                href={item.href}
                aria-current={isActive ? 'page' : undefined}
                className={`flex w-full flex-col items-center gap-[5px] py-[10px] text-center text-xs transition-colors ${
                  // Figma 894-19496 puts the red active accent on the item's
                  // physical LEFT edge (border-l). In RTL a logical border-s
                  // resolves to the right, so use the physical border-l here.
                  isActive
                    ? 'border-l-2 border-danger text-danger'
                    : 'text-primary hover:text-danger'
                }`}
              >
                <Icon className={item.key === 'dashboard' ? 'size-[31px]' : 'h-[30px] w-auto'} />
                <span className="leading-none">{item.label}</span>
              </Link>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
