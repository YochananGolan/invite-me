import { cookies } from 'next/headers'

/**
 * Server session-read seam for the route guard (M1-08).
 *
 * LIVE REALITY (SSR cookie persistence task): the Supabase session is now
 * COOKIE-backed. `src/lib/supabase/browser.ts` uses `@supabase/ssr`
 * `createBrowserClient`, which persists the session to the
 * `sb-<project-ref>-auth-token(.N)` cookie, and `src/proxy.ts` refreshes that
 * cookie on navigation. So a Server Component reading `cookies()` sees a
 * real organizer session once the user is logged in, and this seam gates
 * protected routes end-to-end. The classifier below is UNCHANGED from when the
 * session was localStorage-only: it was already written against the
 * `@supabase/ssr` `sb-<ref>-auth-token` cookie convention, so no executable
 * change was needed to go live — only the browser client had to start writing
 * that cookie. The decision stays 1:1 with the legacy table (absent session →
 * unauthenticated → redirect to `/`).
 *
 * The decision never trusts a client/localStorage value: the guard is
 * server-side only. Service-role (`server.ts`) and the anon/browser factories
 * are irrelevant to the allow/deny decision and are intentionally NOT imported
 * here. Token validity/ownership is enforced server-side by Supabase + RLS on
 * the actual data calls; this seam only decides public/protected routing.
 */

/**
 * Minimal read-only cookie-store shape this seam depends on. Both Next's
 * `cookies()` result and a test fake satisfy it, so tests can inject a fake
 * store WITHOUT a real auth server. (`has` is sufficient for presence; `get`
 * lets us also reject an empty value.)
 */
export interface ReadonlyCookieStore {
  get(name: string): { value: string } | undefined
  getAll(): ReadonlyArray<{ name: string; value: string }>
}

/** The resolved server-side auth decision input. */
export interface ServerAuthState {
  readonly isAuthenticated: boolean
}

/**
 * Supabase auth cookies follow the `sb-<project-ref>-auth-token` convention
 * (chunked as `…-auth-token.0`, `.1` when the value is large) under the
 * `@supabase/ssr` cookie model. We match the prefix/suffix instead of a
 * hard-coded project ref so the seam is environment-agnostic and does not leak
 * the ref into source. The legacy browser storage key is `sb-auth`
 * (localStorage), which is NOT a cookie and so never satisfies this check.
 */
const SUPABASE_AUTH_COOKIE_PREFIX = 'sb-'
const SUPABASE_AUTH_COOKIE_INFIX = '-auth-token'

function isSupabaseAuthCookieName(name: string): boolean {
  return name.startsWith(SUPABASE_AUTH_COOKIE_PREFIX) && name.includes(SUPABASE_AUTH_COOKIE_INFIX)
}

/**
 * Pure classifier over a cookie store: authenticated iff a non-empty Supabase
 * auth cookie is present. Exported for direct unit testing with a fake store
 * (no `next/headers`, no real auth server). This does NOT validate the token
 * cryptographically — ownership/validity is enforced server-side by Supabase +
 * RLS on the actual data calls. The guard's job is the public/protected routing
 * decision, 1:1 with legacy.
 */
export function resolveAuthFromCookies(store: ReadonlyCookieStore): ServerAuthState {
  const hasAuthCookie = store
    .getAll()
    .some((cookie) => isSupabaseAuthCookieName(cookie.name) && cookie.value.length > 0)
  return { isAuthenticated: hasAuthCookie }
}

/**
 * Read the request's cookie store (via `next/headers`) and resolve whether a
 * Supabase session cookie is present. Async because Next 16's `cookies()` is
 * async. The real guard layout awaits this; tests target
 * `resolveAuthFromCookies` with a fake store at the boundary.
 */
export async function getServerAuthState(): Promise<ServerAuthState> {
  const store = await cookies()
  return resolveAuthFromCookies(store)
}
