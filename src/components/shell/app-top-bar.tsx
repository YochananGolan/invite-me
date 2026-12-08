'use client'

import * as React from 'react'
import Link from 'next/link'
import Image from 'next/image'
import { cn } from '@/lib/utils'
import { GuestAddLauncher } from '@/components/guests/guest-add-launcher'
import type { AddGuestMethod } from '@/components/guests/use-guest-addition'

import { he } from '@/i18n/he'
import { LogoutIcon } from '@/components/base/logout-icon'
import { useLogout } from '@/components/shell/use-logout'

/**
 * AppTopBar — the authenticated DESKTOP top bar (Figma 894-18690 Frame 1174).
 *
 * RTL layout: the page title sits on the RIGHT (red, Heebo ~24px); the LEFT
 * cluster holds the logout pill, the "invite guests" pill, a divider, and the
 * remaining-sends counter. The shared shell supplies a continuous fading texture behind the
 * header and page content (same asset as the public header).
 *
 * Desktop-only (md+); the mobile authenticated shell renders AppMobileTopBar.
 */

const REMAINING_SENDS_PLACEHOLDER = 0

interface AppTopBarViewProps {
  isInviteHidden?: boolean
  title: string
  titleControl?: React.ReactNode
  headerControl?: React.ReactNode
  onLogout?: () => void
  remainingSends?: number
  inviteHref?: string
  isDashboard?: boolean
  onAddGuest?: (method: AddGuestMethod) => void
}

/**
 * Presentational toolbar kept separate from auth/navigation wiring so the
 * direction-aware layout can be verified in isolation.
 *
 * DOM order follows reading order rather than physical coordinates:
 * title -> counter -> invite -> logout. The inherited document direction then
 * mirrors the same markup correctly for RTL and LTR locales.
 */
export function AppTopBarView({
  isInviteHidden = false,
  title,
  titleControl,
  headerControl,
  onLogout,
  remainingSends = REMAINING_SENDS_PLACEHOLDER,
  inviteHref,
  isDashboard,
  onAddGuest,
}: AppTopBarViewProps): React.JSX.Element {
  return (
    <header
      className={cn(
        'relative hidden shrink-0 items-center justify-between md:flex',
        isDashboard
          ? 'min-h-[70px] flex-wrap gap-x-6 gap-y-3 px-8 py-[15px] min-[1100px]:px-10'
          : 'h-[90px] px-8',
        headerControl && 'h-auto min-h-[70px] flex-wrap gap-x-6 gap-y-2 py-[15px]',
      )}
    >
      {/* Inline start: page title (physical right in RTL, left in LTR). */}
      {titleControl ?? (
        <h1
          className={cn(
            'relative z-10 font-medium text-danger',
            isDashboard
              ? 'shrink-0 whitespace-nowrap text-[18px] min-[1100px]:text-[22px]'
              : 'text-2xl',
          )}
        >
          {title}
        </h1>
      )}

      {/* Inline end: counter + actions. RTL mirrors this DOM order to match Figma. */}
      <div
        role="group"
        aria-label={he.appShell.topBarActionsAriaLabel}
        className="relative z-10 ms-auto flex shrink-0 items-center gap-5 whitespace-nowrap [&_img]:shrink-0"
      >
        <span
          className={cn(
            'text-black [text-box-trim:trim-both] [text-box-edge:cap_alphabetic]',
            isDashboard ? 'text-[18px]' : 'text-base',
          )}
        >
          {he.appShell.remainingSends}: {remainingSends}
        </span>

        <span className="h-6 w-px bg-neutral-400" aria-hidden="true" />

        {headerControl}

        {!isInviteHidden &&
          (onAddGuest ? (
            <GuestAddLauncher onSelect={onAddGuest} />
          ) : inviteHref ? (
            <Link
              href={inviteHref}
              className={cn(
                'inline-flex items-center gap-[10px] text-primary',
                isDashboard
                  ? 'text-[18px]'
                  : 'rounded-[25px] border border-primary px-4 py-2 text-base hover:bg-primary hover:text-white',
              )}
            >
              {isDashboard ? (
                <Image src="/dashboard/invite.svg" alt="" width={30} height={29} />
              ) : (
                <span aria-hidden="true">＋</span>
              )}
              <span className="[text-box-trim:trim-both] [text-box-edge:cap_alphabetic]">
                {he.appShell.inviteGuests}
              </span>
            </Link>
          ) : (
            <button
              type="button"
              className={cn(
                'inline-flex cursor-pointer items-center gap-[10px] text-primary',
                isDashboard
                  ? 'text-[18px]'
                  : 'rounded-[25px] border border-primary px-4 py-2 text-base hover:bg-primary hover:text-white',
              )}
            >
              <svg viewBox="0 0 24 24" fill="none" className="size-4" aria-hidden="true">
                <path
                  d="M12 5v14M5 12h14"
                  stroke="currentColor"
                  strokeWidth={1.8}
                  strokeLinecap="round"
                />
              </svg>
              <span className="[text-box-trim:trim-both] [text-box-edge:cap_alphabetic]">
                {he.appShell.inviteGuests}
              </span>
            </button>
          ))}

        <button
          type="button"
          onClick={onLogout}
          className={cn(
            'inline-flex cursor-pointer items-center gap-[10px] text-primary',
            isDashboard
              ? 'text-[18px]'
              : 'rounded-[25px] border border-primary px-4 py-2 text-base hover:bg-primary hover:text-white',
          )}
        >
          {isDashboard ? (
            <Image src="/dashboard/logout.svg" alt="" width={34} height={29} />
          ) : (
            <LogoutIcon />
          )}
          <span className="[text-box-trim:trim-both] [text-box-edge:cap_alphabetic]">
            {he.appShell.logout}
          </span>
        </button>
      </div>
      <span
        aria-hidden="true"
        className={cn(
          'pointer-events-none absolute inset-x-8 bottom-0 h-px bg-neutral-300',
          isDashboard && 'min-[1100px]:inset-x-10',
        )}
      />
    </header>
  )
}

export function AppTopBar({
  isInviteHidden,
  title,
  titleControl,
  headerControl,
  remainingSends,
  inviteHref,
  isDashboard,
  onAddGuest,
}: {
  isInviteHidden?: boolean
  title?: string
  titleControl?: React.ReactNode
  headerControl?: React.ReactNode
  remainingSends?: number
  inviteHref?: string
  isDashboard?: boolean
  onAddGuest?: (method: AddGuestMethod) => void
}): React.JSX.Element {
  const handleLogout = useLogout()
  const pageTitle = title ?? he.appShell.defaultTitle

  return (
    <AppTopBarView
      isInviteHidden={isInviteHidden}
      title={pageTitle}
      titleControl={titleControl}
      headerControl={headerControl}
      remainingSends={remainingSends}
      inviteHref={inviteHref}
      isDashboard={isDashboard}
      onAddGuest={onAddGuest}
      onLogout={() => void handleLogout()}
    />
  )
}
