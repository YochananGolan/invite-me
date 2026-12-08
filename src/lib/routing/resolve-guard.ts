import { GUARD_REDIRECT_TARGET, isPublicPath } from './public-paths'

/**
 * Pure guard decision (M1-08). Combines the public-path allowlist with the
 * server-resolved session flag into a single, synchronously-testable outcome.
 * The async guarded-layout wrapper is a thin shell over this function, which is
 * what the Vitest matrix targets.
 *
 * Behavior is 1:1 with the legacy `pages/_app.js` guard:
 *   if (!session && !isPublicPath) router.replace('/')
 * i.e. redirect ONLY an unauthenticated request to a NON-public path, and the
 * target is ALWAYS the literal `/` with NO destination capture/restoration
 * (no `?redirect=`/`returnTo`/`next` — report.md §6).
 */

export type GuardDecision =
  | { readonly action: 'allow' }
  | { readonly action: 'redirect'; readonly to: typeof GUARD_REDIRECT_TARGET }

const ALLOW: GuardDecision = { action: 'allow' }
const REDIRECT_HOME: GuardDecision = { action: 'redirect', to: GUARD_REDIRECT_TARGET }

/**
 * Resolve the guard decision for a request.
 *
 * @param pathname        the requested route path (e.g. `/dashboard`).
 * @param isAuthenticated whether the server resolved a valid Supabase session.
 * @returns `allow` for public paths or any authenticated request; otherwise a
 *          `redirect` to `/`. The redirect carries NO destination — the target
 *          is the hard-coded literal `/`, matching legacy.
 */
export function resolveGuard(pathname: string, isAuthenticated: boolean): GuardDecision {
  if (isPublicPath(pathname)) return ALLOW
  if (isAuthenticated) return ALLOW
  return REDIRECT_HOME
}
