import { redirect } from 'next/navigation'

import { AuthenticatedShell } from '@/components/shell/authenticated-shell'
import { getServerAuthState } from '@/lib/routing/server-auth-state'
import { GUARD_REDIRECT_TARGET } from '@/lib/routing/public-paths'

/**
 * Guarded route-group layout (M1-08) — the server-side route guard.
 *
 * This is the Next.js App Router equivalent of the legacy client-side
 * `pages/_app.js` guard, rebuilt 1:1 (we rewrite the UI, not the UX):
 *   if (!session && !isPublicPath && !isGuestPage) router.replace('/')
 *
 * Every route under `(protected)/` is guarded by construction — the group holds
 * NO public paths (the public set lives in `(marketing)`, the top-level guest
 * RSVP route, and the unguarded dev/QA groups). So the decision here reduces to:
 * read the server session; when there is NO valid Supabase session,
 * `redirect('/')` server-side (matching legacy `router.replace('/')`, with NO
 * destination capture/restoration). The public-path allowlist + `resolveGuard`
 * remain the shared decision table (see `src/lib/routing/`) for a future
 * `middleware.ts` that classifies by pathname.
 *
 * The check is server-side and reads the Supabase session via `cookies()`; it
 * NEVER trusts a client/localStorage value for the allow/deny decision. Pages
 * inside this group must NOT re-implement a client-side auth gate — ownership is
 * enforced server-side by Supabase + RLS on the data calls, not by this routing
 * guard.
 */
export default async function ProtectedLayout({ children }: { children: React.ReactNode }) {
  const { isAuthenticated } = await getServerAuthState()

  if (!isAuthenticated) {
    // Always `/`, no `?redirect=`/`returnTo` — 1:1 with legacy router.replace('/').
    redirect(GUARD_REDIRECT_TARGET)
  }

  // Guard passed: the authenticated product screens render inside the
  // authenticated shell — desktop RIGHT sidebar + top bar (Figma 894-18690),
  // mobile top bar + app-variant bottom nav (894-20338). This is the logged-in
  // chrome, NOT the public top-nav. The guard decision above is unchanged — the
  // shell only supplies chrome after allow.
  return <AuthenticatedShell>{children}</AuthenticatedShell>
}
