'use client'

import * as React from 'react'
import { usePathname } from 'next/navigation'
import { ShellPageContext, type ShellPageInfo } from './shell-page-context'

import { Toaster } from '@/components/base/toaster'
import { MobileBottomNav } from '@/components/shell/mobile-tab-bar'
import { AppSidebar } from '@/components/shell/app-sidebar'
import { AppTopBar } from '@/components/shell/app-top-bar'
import { AppMobileTopBar } from '@/components/shell/app-mobile-top-bar'
import { cn } from '@/lib/utils'
import { ROUTES } from './nav-items'
import { he } from '@/i18n/he'

/**
 * AuthenticatedShell — the logged-in product chrome (Figma 894-18690 desktop,
 * 894-20338 mobile). This is DISTINCT from the public AppShell top-nav:
 *
 *   desktop (md+): a fixed RIGHT sidebar (AppSidebar, 75px) + a top bar
 *     (AppTopBar: title / logout / invite / counter). Content is inset from the
 *     right by the sidebar width.
 *   mobile (<md): a top bar (AppMobileTopBar: avatar / logo / title) + content
 *     + the app-variant MobileBottomNav (791-461), fixed at the bottom.
 *
 * The two shells share the same nav primitives (nav-items config, currentColor
 * icon approach, MobileBottomNav) — "one nav system", two chromes, matching the
 * public-vs-authenticated split in Figma.
 *
 * `title` sets the desktop top-bar heading and the mobile heading. It is passed
 * by the (protected) layout (a sensible default) and can be overridden later
 * per page when real screens land.
 */
export function AuthenticatedShell({
  children,
  title,
  contentClassName,
}: {
  children: React.ReactNode
  title?: string
  contentClassName?: string
}): React.JSX.Element {
  const [pageInfo, setPageInfo] = React.useState<ShellPageInfo | null>(null)
  const [isMoreOpen, setIsMoreOpen] = React.useState(false)
  const pathname = usePathname()
  const isDashboardRoute = pathname === ROUTES.dashboard
  const isGuestsRoute = pathname === ROUTES.guests
  const isEventDetailsRoute = pathname === ROUTES.eventDetails
  const isInvitationRoute = pathname === ROUTES.invitation
  const isPastEventsRoute = pathname === ROUTES.pastEvents
  const isGuidesRoute = pathname === ROUTES.appGuides
  const isHelpRoute = pathname === ROUTES.help
  // Route chrome is known before the dashboard's asynchronous data arrives.
  const pageTitle =
    pageInfo?.title ??
    (isDashboardRoute
      ? he.dashboard.title
      : isGuestsRoute
        ? he.guestList.reportsTitle
        : isEventDetailsRoute
          ? he.pages.eventDetails
          : isPastEventsRoute
            ? he.pastEvents.title
            : isGuidesRoute
              ? he.header.nav.guides
              : isHelpRoute
                ? he.pages.help
                : title)
  return (
    <ShellPageContext.Provider value={setPageInfo}>
      <div
        className={cn(
          'relative isolate flex min-h-screen flex-col overflow-x-clip',
          isInvitationRoute ? 'bg-neutral-200' : 'bg-white',
          isMoreOpen && 'mobile-more-open',
        )}
      >
        {!isInvitationRoute && (
          <div
            aria-hidden="true"
            className="public-page-backdrop pointer-events-none absolute inset-x-0 top-0 h-[102px] md:h-[544px]"
          />
        )}
        {/* Desktop: fixed right sidebar (md+). */}
        <AppSidebar />

        {/* Content column — inset from the right by the 75px sidebar on desktop.
          The sidebar is pinned to the physical right edge, so the content must
          clear it on the right: in RTL the logical inline-end resolves to the
          LEFT, so a physical right margin (mr) is required here, not me-*. */}
        <div
          className={cn(
            'relative z-10 flex flex-col md:mr-[75px]',
            isInvitationRoute ? 'h-dvh min-h-0' : 'min-h-screen',
          )}
        >
          {/* Desktop top bar (md+) and mobile top bar (<md). */}
          {!isInvitationRoute && (
            <>
              <AppTopBar
                title={pageTitle}
                titleControl={pageInfo?.titleControl}
                headerControl={pageInfo?.desktopHeaderControl}
                remainingSends={pageInfo?.remainingSends}
                inviteHref={pageInfo?.inviteHref}
                isDashboard={
                  pageInfo?.isDashboard ??
                  (isDashboardRoute ||
                    isGuestsRoute ||
                    isEventDetailsRoute ||
                    isPastEventsRoute ||
                    isGuidesRoute ||
                    isHelpRoute)
                }
                onAddGuest={pageInfo?.onAddGuest}
                isInviteHidden={isPastEventsRoute}
              />
              <AppMobileTopBar
                title={pageTitle}
                titleControl={pageInfo?.mobileTitleControl}
                headerControl={pageInfo?.mobileHeaderControl}
              />
            </>
          )}

          {/* Page content. Bottom padding on mobile clears the fixed app bottom nav. */}
          <main
            className={cn(
              'w-full flex-1',
              isInvitationRoute ? 'flex min-h-0 flex-col pb-[49px] md:pb-0' : 'pb-24 md:pb-6',
              isDashboardRoute && 'flex flex-col',
              contentClassName,
            )}
          >
            {children}
          </main>
        </div>

        {/* Mobile app-variant bottom navigation (<md). */}
        <MobileBottomNav variant="app" onMoreOpenChange={setIsMoreOpen} />

        {/* Single app-wide toast viewport. */}
        <Toaster />
      </div>
    </ShellPageContext.Provider>
  )
}
