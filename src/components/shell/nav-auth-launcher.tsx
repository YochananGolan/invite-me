'use client'

import * as React from 'react'

import { AuthModal } from '@/components/auth/auth-modal'

/**
 * NavAuthLauncher — owns the auth-modal open state and is the ONLY place the
 * explicit login button opens the EXISTING AuthModal (internals unchanged).
 *
 * It exposes `openLogin` to its children via a render-prop so any nav trigger
 * (the desktop top-nav login pill, or any future login affordance) can open the
 * modal without each one owning modal state. Example:
 *
 *   <NavAuthLauncher>
 *     {({ openLogin }) => <DesktopTopNav onLoginClick={openLogin} />}
 *   </NavAuthLauncher>
 *
 * MOBILE: the approved Figma public mobile header (821-110612) carries a login
 * ICON (PublicMobileTopBar), which calls this SAME `openLogin`. The mobile
 * bottom bars (791-337 / 791-461) have no login tab — mobile login lives in the
 * top header, not the bottom tab bar.
 */

export interface NavAuthLauncherRenderProps {
  /** Opens the auth modal. */
  openLogin: () => void
}

export interface NavAuthLauncherProps {
  children: (props: NavAuthLauncherRenderProps) => React.ReactNode
}

export function NavAuthLauncher({ children }: NavAuthLauncherProps): React.JSX.Element {
  const [open, setOpen] = React.useState(false)
  const openLogin = React.useCallback((): void => setOpen(true), [])

  return (
    <>
      {children({ openLogin })}
      <AuthModal open={open} onOpenChange={setOpen} />
    </>
  )
}
