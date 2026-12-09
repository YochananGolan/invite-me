import * as React from 'react'

import { MobileBottomNav } from '@/components/shell/mobile-tab-bar'
import { PublicNav } from '@/components/shell/public-nav'

/**
 * PublicPageShell — the shared chrome for a standalone PUBLIC page (the
 * marketing stub routes). It renders the SAME public nav surface the landing
 * uses — the desktop top-nav (md+) via <PublicNav/> and the public mobile
 * bottom bar (<md) — around a single <main> landmark.
 *
 * It deliberately does NOT mount a <Toaster/>: the (marketing) route group's
 * layout already provides exactly one app-wide toast viewport, so using the
 * full AppShell here (which mounts its own Toaster) would double it. Keeping the
 * nav surface identical to the landing's is what makes "one shared nav" true.
 */
export function PublicPageShell({ children }: { children: React.ReactNode }): React.JSX.Element {
  return (
    <>
      <PublicNav />
      <main className="flex flex-1 flex-col pb-[49px] md:pb-0">{children}</main>
      <MobileBottomNav variant="public" />
    </>
  )
}
