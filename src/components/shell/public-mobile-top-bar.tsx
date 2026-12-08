'use client'

import * as React from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { usePathname } from 'next/navigation'

import { he } from '@/i18n/he'
import { FooterLogoBadge } from '@/components/landing/footer-logo-badge'
import { HeroArtwork } from '@/components/landing/hero-artwork'
import { PUBLIC_NAV_ITEMS } from '@/components/shell/nav-items'
import { resolveActiveNavKey } from '@/components/shell/use-active-nav-item'

/**
 * PublicMobileTopBar — the PUBLIC mobile top header (Figma 821-110612).
 *
 * Mobile-only (<md); the desktop top-nav (DesktopTopNav) governs md+. Same
 * family as the authenticated AppMobileTopBar, but the PUBLIC variant:
 *   - LEFT: a login/account ICON (not an avatar) that opens the EXISTING
 *     AuthModal via the shared `onLoginClick` (NavAuthLauncher.openLogin) — the
 *     same login flow the desktop login pill uses. One modal / one auth
 *     authority; no second modal is created here.
 *   - RIGHT: the two-line, right-aligned slogan (Heebo Regular ~12px) followed
 *     by the Meet badge from the footer, scaled to 44px.
 *   - A red page-title row (Heebo Medium 16px #C70700, right-aligned) showing
 *     the current public page's own title, derived from the active nav item.
 *     Omitted on the landing (home) where there is no distinct page title.
 *
 * Background: the real Figma radiating "lights" image uses the same crop and
 * fade as the shared public-page backdrop, continuing below the header.
 *
 * In-flow (not fixed), mirroring AppMobileTopBar: it sits at the top of the
 * document so no <main> top padding is needed.
 */

export interface PublicMobileTopBarProps {
  /** Opens the shared AuthModal (wired by NavAuthLauncher). */
  onLoginClick: () => void
  secondaryContent?: React.ReactNode
}

export function PublicMobileTopBar({
  onLoginClick,
  secondaryContent,
}: PublicMobileTopBarProps): React.JSX.Element {
  const pathname = usePathname()
  const activeKey = resolveActiveNavKey(PUBLIC_NAV_ITEMS, pathname)
  // The page's own title in the red row: the active public item's label, except
  // on home where there is no distinct page title (omit the row there).
  const activeItem = PUBLIC_NAV_ITEMS.find((item) => item.key === activeKey)
  const pageTitle =
    activeItem && activeItem.key !== 'home'
      ? activeItem.key === 'guides'
        ? he.guides.heading
        : activeItem.label
      : null

  return (
    <header dir="rtl" className="fixed inset-x-0 top-0 z-40 w-full bg-white md:hidden">
      <div
        aria-hidden="true"
        className="public-mobile-header-texture pointer-events-none absolute inset-0"
      />
      {activeKey === 'home' && !secondaryContent ? (
        <div className="relative h-[85px] overflow-hidden border-b border-[#e0e0e0]">
          <button
            type="button"
            onClick={onLoginClick}
            aria-label={he.header.mobile.loginAriaLabel}
            className="absolute left-[15px] top-[13px] z-10 flex size-[23.81px] cursor-pointer items-center justify-center text-primary"
          >
            <Image src="/nav/mobile-user.svg" alt="" width={24} height={24} className="size-full" />
          </button>
          <h1
            aria-label={he.hero.mobileHeading.join(' ')}
            className="absolute right-[137px] top-[9px] z-10 w-[min(150px,calc(100vw-190px))] text-right text-[15px] font-medium leading-[16px] text-danger"
          >
            {he.hero.mobileHeading.map((line) => (
              <span key={line} className="block whitespace-nowrap">
                {line}
              </span>
            ))}
          </h1>
          <p
            dir="rtl"
            className="absolute right-[137px] top-[60px] z-10 whitespace-nowrap text-right text-[12px] text-black"
          >
            {he.hero.price}
          </p>
          <Link
            href="/"
            aria-label={he.header.mobile.logoAriaLabel}
            className="absolute right-[15px] top-0 h-[81.236px] w-[109px] cursor-pointer"
          >
            <HeroArtwork idPrefix="mobile-hero-artwork" className="block size-full" />
          </Link>
        </div>
      ) : (
        <>
          {/* ROW 1: login icon (left) · slogan + logo badge (right). */}
          <div className="relative flex h-[50px] items-center justify-between overflow-hidden px-[15px]">
            {/* FAR RIGHT (RTL start) → LEFT edge: the logo badge sits at the RTL
            start (far right) with the slogan beside it, then the login icon at
            the RTL end (left edge). Under dir=rtl the FIRST DOM child renders at
            the right edge and the LAST at the left, so DOM order is
            [badge+slogan] → [login icon] to match Figma 821-110612. */}
            <div className="absolute right-[15px] top-[3px] z-10 flex items-center gap-[9.041px]">
              {/* Keep the ring, mark and wordmark identical to the footer. */}
              <FooterLogoBadge size={44} ariaLabel={he.header.mobile.logoAriaLabel} />
              <span className="flex flex-col text-right text-[12.055px] leading-[13.26px] text-black">
                {he.header.mobile.slogan.map((line) => (
                  <span key={line}>{line}</span>
                ))}
              </span>
            </div>

            {/* LEFT edge (RTL end): the login/account icon — the mobile login entry
            point. Keyboard-activatable <button> labelled via he.ts. */}
            <button
              type="button"
              onClick={onLoginClick}
              aria-label={he.header.mobile.loginAriaLabel}
              className="absolute left-[15px] top-[13.03px] z-10 flex size-[23.81px] cursor-pointer items-center justify-center text-primary"
            >
              <Image
                src="/nav/mobile-user.svg"
                alt=""
                width={24}
                height={24}
                className="size-full"
              />
            </button>
          </div>

          {/* 1px divider under row 1 (Figma imgLine39, Gray Light #E0E0E0). */}
          <div className="h-px w-full bg-[#e0e0e0]" />

          {/* ROW 2: red page-title row. Omitted on home (no distinct page title). */}
          {secondaryContent ? (
            <div className="relative h-[50px] px-[15px]">{secondaryContent}</div>
          ) : pageTitle ? (
            <div className="relative h-[57px] px-[15px]">
              <h1 className="absolute right-[15px] top-[12px] text-right text-[16px] font-medium text-danger">
                {pageTitle}
              </h1>
              <span
                aria-hidden="true"
                className="absolute bottom-[14px] right-[15px] h-px w-[30px] bg-primary"
              />
            </div>
          ) : null}
        </>
      )}
    </header>
  )
}
