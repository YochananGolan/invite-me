'use client'

import * as React from 'react'

import { DesktopTopNav } from '@/components/shell/desktop-top-nav'
import { NavAuthLauncher } from '@/components/shell/nav-auth-launcher'
import { PublicMobileTopBar } from '@/components/shell/public-mobile-top-bar'

/**
 * PublicNav — the shared PUBLIC top navigation, wired through NavAuthLauncher so
 * every login affordance opens the ONE existing AuthModal.
 *
 * It renders both responsive bands from the same auth launcher:
 *   - desktop (md+): the DesktopTopNav band (Figma 791-5077), login pill → openLogin.
 *   - mobile (<md): the PublicMobileTopBar (Figma 821-110612), login icon → the
 *     SAME openLogin. The approved Figma mobile frame DOES carry a top header
 *     with the login entry point, so the public mobile pages are no longer
 *     header-less.
 *
 * The public mobile BOTTOM bar (`MobileBottomNav variant="public"`) is still
 * rendered separately by the host page (landing / PublicPageShell) — it is a
 * fixed, non-login bar that needs no modal wiring. Rendering the mobile top
 * header here means it travels with the shared nav to BOTH the landing and the
 * marketing pages.
 */
export interface PublicNavProps {
  variant?: 'default' | 'landing'
  mobileSecondary?: React.ReactNode
  breadcrumbLabel?: string
}

export function PublicNav({
  variant = 'default',
  mobileSecondary,
  breadcrumbLabel,
}: PublicNavProps): React.JSX.Element {
  return (
    <NavAuthLauncher>
      {({ openLogin }) => (
        <>
          <PublicMobileTopBar onLoginClick={openLogin} secondaryContent={mobileSecondary} />
          <div
            aria-hidden="true"
            className={`${mobileSecondary ? 'h-[101px]' : variant === 'landing' ? 'h-[85px]' : 'h-[108px]'} md:hidden`}
          />
          <div className="hidden md:block">
            <DesktopTopNav
              onLoginClick={openLogin}
              variant={variant}
              breadcrumbLabel={breadcrumbLabel}
            />
          </div>
        </>
      )}
    </NavAuthLauncher>
  )
}
