/**
 * Public-path allowlist for the server-side route guard (M1-08).
 *
 * This is the SINGLE source of the public/protected decision (no magic strings),
 * so both the guarded route-group layout and any future `middleware.ts` import
 * the same table. It rebuilds the LEGACY guard 1:1 — we rewrite the UI, not the
 * UX (docs route-guard-audit/report.md §2, §3). The only mechanism changes vs
 * legacy are the session SOURCE (Supabase session, not localStorage) and the
 * guard LOCATION (server-side App Router, not client `pages/_app.js`); the
 * decision table itself is identical.
 *
 * Legacy `publicPaths` = `['/', '/terms', '/verify-email']` plus the dynamic
 * guest route matched by `router.pathname.startsWith('/[eventId]/[guestId]')`.
 * The owner confirmed two additions on top of the strict legacy set:
 *  - `/contact` is PUBLIC (Figma treats it as a public SEO surface; owner
 *    override of legacy, which guarded it).
 *  - the marketing SEO pages prices/blog/management-tools/guides are PUBLIC (new
 *    SEO surfaces with no legacy equivalent; owner decision).
 * Everything else is guarded. The redirect target is ALWAYS `/` with NO
 * destination capture/restoration (legacy `router.replace('/')`).
 */

/** The literal `/` destination every unauthenticated redirect lands on. */
export const GUARD_REDIRECT_TARGET = '/' as const

/**
 * Static public paths (exact-match). `as const` keeps them literal so the
 * derived type is a precise union, mirroring `contract-constants.ts`.
 */
export const PUBLIC_PATHS = {
  /** Public landing (`(marketing)` → `/`). Legacy `publicPaths`. */
  Home: '/',
  /** Terms page. Legacy `publicPaths`. */
  Terms: '/terms',
  /** Email-verification landing. Legacy `publicPaths`. */
  VerifyEmail: '/verify-email',
  /** Contact page — owner override: public in the new app (Figma SEO surface). */
  Contact: '/contact',
  /** Marketing: packages/prices — new public SEO surface (owner decision). */
  Prices: '/prices',
  /** Marketing: blog index — new public SEO surface (owner decision). */
  Blog: '/blog',
  /** Marketing: management-tools — new public SEO surface (owner decision). */
  ManagementTools: '/management-tools',
  /** Marketing: guides index — new public SEO surface (owner decision). */
  Guides: '/guides',
  /**
   * OAuth code-exchange landing (`src/app/auth/callback/route.ts`). Must be
   * reachable WITHOUT a session: the user arrives here from Google before the
   * session cookie exists, and the handler itself exchanges the code and sets
   * the session. Guarding it would redirect the callback away before it can.
   */
  AuthCallback: '/auth/callback',
} as const

export type PublicPath = (typeof PUBLIC_PATHS)[keyof typeof PUBLIC_PATHS]

/**
 * The PUBLIC guest RSVP route — the new equivalent of legacy
 * `/[eventId]/[guestId]`. Legacy matched it as `router.pathname ===
 * '/[eventId]/[guestId]'` (the `startsWith` was redundant since that route has
 * no deeper sub-routes). We mirror that EXACTLY: a guest route is a concrete
 * path of EXACTLY two non-empty segments (`/<eventId>/<guestId>`), both
 * non-empty. This is deliberately tight — a single-segment path (e.g.
 * `/dashboard`) and a three-plus-segment path are NOT guest routes, so a future
 * `middleware.ts` reusing this table never misclassifies a deeper protected
 * path as public. The guest route is public and server-reachable with no
 * organizer session (report.md §4).
 */
function isGuestRsvpPath(pathname: string): boolean {
  const segments = pathname.split('/').filter(Boolean)
  return segments.length === 2
}

const STATIC_PUBLIC_PATHS: ReadonlySet<string> = new Set(Object.values(PUBLIC_PATHS))

/**
 * Classify a pathname as PUBLIC (not guarded) or not. Exact-match for the
 * static allowlist; an exactly-two-segment match for the dynamic guest RSVP
 * route (mirrors legacy's `/[eventId]/[guestId]`). Everything else is guarded.
 */
export function isPublicPath(pathname: string): boolean {
  if (STATIC_PUBLIC_PATHS.has(pathname)) return true
  return isGuestRsvpPath(pathname)
}
