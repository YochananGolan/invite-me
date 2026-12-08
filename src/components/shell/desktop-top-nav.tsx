'use client'

import * as React from 'react'
import { BrandLogo } from '@/components/base/brand-logo'
import Link from 'next/link'
import { usePathname } from 'next/navigation'

import { cn } from '@/lib/utils'
import { he } from '@/i18n/he'
import { Button } from '@/components/base/button'
import { IconHome } from '@/components/shell/nav-icons'
import { PUBLIC_NAV_ITEMS, ROUTES } from '@/components/shell/nav-items'
import { resolveActiveNavKey } from '@/components/shell/use-active-nav-item'

/**
 * DesktopTopNav — pixel-perfect desktop top navigation (Figma 791-5077).
 *
 * Layout (RTL):
 *   - Header band: bg-[#EEECEC] (neutral-200), full width, 90px tall.
 *     RIGHT: the real meet-logo.svg (~73px) + a two-line Heebo tagline.
 *     LEFT: a 30px-gap row of [login pill] + [nav links group] + [home icon].
 *   - Breadcrumbs sit below the tagline, beside the logo, inside the header band.
 *
 * The shared marketing layout carries the real Figma radiating-lights texture
 * (`public/nav/header-lights.png`, node 791-5077) behind this band and content.
 */

export interface DesktopTopNavProps {
  /** Opens the auth modal (wired by NavAuthLauncher). */
  onLoginClick: () => void
  variant?: 'default' | 'landing'
  breadcrumbLabel?: string
}

export function DesktopTopNav({
  onLoginClick,
  variant = 'default',
  breadcrumbLabel,
}: DesktopTopNavProps): React.JSX.Element {
  const pathname = usePathname()
  const activeKey = resolveActiveNavKey(PUBLIC_NAV_ITEMS, pathname)

  // Breadcrumb current-page label: the active public item's label, if any.
  const activeItem = PUBLIC_NAV_ITEMS.find((item) => item.key === activeKey)
  const currentLabel = breadcrumbLabel ?? (activeItem ? activeItem.label : null)

  if (variant === 'landing') {
    return (
      <header className="relative z-40 h-[88px] w-full">
        <div className="page-container flex h-[84px] items-center" dir="ltr">
          <div className="ml-[11px] flex w-[calc(100%-clamp(280px,33.125vw,636px)-24px)] max-w-[870px] items-center justify-between gap-3 min-[1200px]:gap-[23px]">
            <Button
              variant="outline"
              color="primary"
              onClick={onLoginClick}
              className="h-[48px] w-[100px] shrink-0 rounded-[25px] border-primary px-0 py-0 text-[15px] text-primary min-[1200px]:w-[130px] min-[1200px]:text-[18px]"
            >
              {he.header.login}
            </Button>
            <nav
              aria-label={he.header.navAriaLabel}
              className="flex min-w-0 items-center justify-end gap-2 min-[1200px]:gap-[23px]"
              dir="rtl"
            >
              <Link
                href={ROUTES.home}
                aria-label={he.header.homeIconAriaLabel}
                aria-current="page"
                className="text-danger"
              >
                <IconHome className="h-[15px] w-[18px]" />
              </Link>
              {PUBLIC_NAV_ITEMS.filter((item) => item.href !== ROUTES.home).map((item) => (
                <Link
                  key={item.key}
                  href={item.href}
                  className="whitespace-nowrap text-[13px] text-primary min-[1200px]:text-[18px]"
                >
                  {item.label}
                </Link>
              ))}
            </nav>
          </div>
        </div>
        <div className="absolute inset-x-0 top-[87px] h-px bg-neutral-300" />
      </header>
    )
  }

  return (
    <header className="w-full border-b border-neutral-300">
      {/* The route's shared light texture continues through this band and
          fades below it instead of stopping at the divider. */}
      <div
        className="relative flex h-[90px] w-full items-center justify-between gap-4"
        style={{ paddingInline: 'max(clamp(15px, 2vw, 32px), calc((100vw - 1570px) / 2))' }}
      >
        {/* RIGHT (RTL start): logo + two-line tagline. */}
        <div className="relative z-10 flex shrink-0 items-center gap-[clamp(8px,0.8vw,15px)]">
          <BrandLogo size={73} />
          <div className="flex flex-col items-start gap-[8px]">
            <span className="flex flex-col text-[clamp(13px,1.05vw,20px)] leading-[1.1] text-neutral-900">
              {he.header.tagline.map((line) => (
                <span key={line}>{line}</span>
              ))}
            </span>
            <div className="flex items-center gap-[7px] text-[clamp(10px,0.735vw,14px)] leading-none">
              <Link href={ROUTES.home} className="text-primary">
                {he.header.breadcrumbHome}
              </Link>
              {currentLabel ? (
                <>
                  <span aria-hidden="true" className="text-primary">
                    ›
                  </span>
                  <span className="text-neutral-900">{currentLabel}</span>
                </>
              ) : null}
            </div>
          </div>
        </div>

        {/* LEFT (RTL end): per Figma 791-5077 the visual left-to-right order is
            [home icon][nav links][login pill], with the login pill as the
            far-left element. Under dir=rtl the FIRST DOM child renders at the
            group's right edge and the LAST at its left, so DOM order must be
            [home icon] → [nav links] → [login pill] to put the pill leftmost. */}
        <div className="relative z-10 flex min-w-0 items-center gap-[clamp(12px,1.56vw,30px)]">
          <Link
            href={ROUTES.home}
            aria-label={he.header.homeIconAriaLabel}
            aria-current={activeKey === 'home' ? 'page' : undefined}
            className={cn(activeKey === 'home' ? 'text-danger' : 'text-primary')}
          >
            <IconHome className="h-[15px] w-[18px]" />
          </Link>

          <nav
            aria-label={he.header.navAriaLabel}
            className="flex items-center gap-[clamp(10px,1.2vw,23px)]"
          >
            {PUBLIC_NAV_ITEMS.filter((item) => item.href !== ROUTES.home).map((item) => {
              const isActive = item.key === activeKey
              return (
                <Link
                  key={item.key}
                  href={item.href}
                  aria-current={isActive ? 'page' : undefined}
                  className={cn(
                    'whitespace-nowrap text-[clamp(14px,0.94vw,18px)]',
                    isActive ? 'text-danger' : 'text-primary',
                  )}
                >
                  {item.label}
                </Link>
              )
            })}
          </nav>

          <Button
            variant="outline"
            color="primary"
            onClick={onLoginClick}
            className="h-[40px] w-[clamp(90px,5.73vw,110px)] shrink-0 rounded-[25px] border-primary px-0 py-0 text-[clamp(14px,0.94vw,18px)] text-primary"
          >
            {he.header.login}
          </Button>
        </div>
      </div>
    </header>
  )
}
