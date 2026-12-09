import * as React from 'react'

import { Toaster } from '@/components/base/toaster'
import { MobileBottomNav, type NavVariant } from '@/components/shell/mobile-tab-bar'
import { PublicNav } from '@/components/shell/public-nav'

/**
 * AppShell — the single application shell that supplies the shared navigation
 * chrome around a page's content.
 *
 * It renders exactly ONE navigation system (no bespoke header/text-logo/footer
 * placeholder links anymore): the pixel-perfect `DesktopTopNav` (Figma
 * 791-5077, visible md+) via the client `PublicNav` wrapper (which wires it
 * through `NavAuthLauncher` so the login pill opens the existing `AuthModal`),
 * plus the variant-aware `MobileBottomNav` fixed at the bottom (<md).
 *
 * AppShell is a Server Component, so it CANNOT inline NavAuthLauncher's
 * render-prop here: passing a function as `children` to a Client Component
 * across the server/client boundary throws "Functions are not valid as a child
 * of Client Components". `PublicNav` ('use client') keeps that render-prop
 * entirely client-side. The `variant` selects which nav set renders:
 *   - 'app'    → APP_NAV_ITEMS (protected product screens; the default).
 *   - 'public' → PUBLIC_NAV_ITEMS (marketing / dev catalogue surfaces).
 *
 * Main content keeps bottom padding (pb-24 md:pb-6) so it clears the fixed
 * mobile bar, and a single <Toaster/> is mounted here so the whole app shares
 * one toast viewport.
 *
 * The desktop top-nav intentionally has NO in-nav footer — the approved Figma
 * desktop frame (791-5077) does not include one, and the landing supplies its
 * own `LandingFooter`. The previous bespoke placeholder footer was removed with
 * the rest of the placeholder header chrome.
 */
export function AppShell({
  children,
  variant = 'app',
}: {
  children: React.ReactNode
  variant?: NavVariant
}): React.JSX.Element {
  return (
    <div className="flex min-h-screen flex-col bg-white">
      {/* Desktop top-nav (md+), wired so the login pill opens the AuthModal.
          Rendered via the client PublicNav wrapper so the NavAuthLauncher
          render-prop never crosses the server/client boundary. */}
      <PublicNav />

      {/* Page content. Extra bottom padding on mobile keeps content clear of
          the fixed bottom nav. */}
      <main className="w-full flex-1 pb-24 md:pb-6">{children}</main>

      {/* Mobile bottom navigation (<md): the single variant-aware, route-active
          bar. It is fixed, z-30, md:hidden. */}
      <MobileBottomNav variant={variant} />

      {/* Single app-wide toast viewport. */}
      <Toaster />
    </div>
  )
}
