'use client'

import * as React from 'react'
import Image from 'next/image'
import { BrandLogo } from '@/components/base/brand-logo'

import { he } from '@/i18n/he'
import { useLogout } from '@/components/shell/use-logout'

/**
 * AppMobileTopBar — the authenticated MOBILE top bar (Figma 894-20338).
 *
 * A logout button on the LEFT, the Meet logo centered, and the page title below
 * in red. The authenticated mobile shell pairs this with the app-variant bottom
 * nav (791-461). Mobile-only (<md); desktop uses the sidebar + top bar.
 *
 * The left control is the REAL logout action: it reuses the shared `useLogout`
 * authority (same sign-out path as the desktop top bar) so logout works
 * identically on mobile.
 */
export function AppMobileTopBar({
  title,
  titleControl,
  headerControl,
}: {
  title?: string
  titleControl?: React.ReactNode
  headerControl?: React.ReactNode
}): React.JSX.Element {
  const pageTitle = title ?? he.appShell.defaultTitle
  const logout = useLogout()

  return (
    <header dir="rtl" className="relative h-[102px] shrink-0 md:hidden">
      <div className="app-mobile-header-row relative flex h-[50px] items-center justify-center">
        <button
          type="button"
          onClick={() => void logout()}
          aria-label={he.appShell.logout}
          className="absolute left-[15px] top-[13.03px] flex size-[23.81px] cursor-pointer items-center justify-center text-primary"
        >
          <Image src="/nav/mobile-user.svg" alt="" width={24} height={24} className="size-full" />
        </button>
        <BrandLogo size={44} ariaLabel={he.appShell.logoAriaLabel} />
        {headerControl}
      </div>
      <div className="mt-[10px] flex items-center gap-[10px]">
        <span aria-hidden="true" className="h-px min-w-0 flex-1 bg-[#e0e0e0]" />
        {titleControl ?? (
          <h1 className="text-center text-[16px] font-medium leading-normal text-danger">
            {pageTitle}
          </h1>
        )}
        <span aria-hidden="true" className="h-px min-w-0 flex-1 bg-[#e0e0e0]" />
      </div>
    </header>
  )
}
