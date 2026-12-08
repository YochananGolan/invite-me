import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'

/**
 * Session-refresh proxy (M1-06 ↔ M1-08 seam).
 *
 * This is the Next.js 16 `proxy` file convention (the renamed, nodejs-runtime
 * successor to `middleware`; see the Next 16 upgrade guide
 * https://nextjs.org/docs/messages/middleware-to-proxy). It runs on navigation
 * requests before the matched route renders.
 *
 * SINGLE RESPONSIBILITY: keep the `@supabase/ssr` cookie session FRESH on every
 * navigation. It builds a per-request server client over the request/response
 * cookie jar, triggers one lazy auth read (`getClaims()`), and writes any
 * rotated auth cookies back onto the response so the browser — and the next
 * Server Component render, including the M1-08 route guard reading
 * `server-auth-state.ts` — sees a non-expired session.
 *
 * It does NOT re-implement the allow/deny decision. The sole route gate is the
 * `(protected)/layout.tsx` Server Component guard + the shared
 * `src/lib/routing/*` decision table (`isPublicPath` + `resolveGuard`). Keeping
 * the decision in one place avoids a drifting second guard; this proxy only
 * refreshes. The official `@supabase/ssr` Next.js pattern is followed: cookies
 * are written to BOTH the request (so downstream `getAll` within this request
 * sees the refreshed values) and the response (so the browser receives
 * `Set-Cookie`).
 */
export async function proxy(request: NextRequest): Promise<NextResponse> {
  let response = NextResponse.next({ request })

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY

  // Env is validated at construction in the Supabase factories; if it is absent
  // here (e.g. a misconfigured preview), skip refresh rather than 500 the whole
  // app — the guard still runs and treats "no session cookie" as unauthenticated.
  if (!supabaseUrl || !supabaseAnonKey) {
    return response
  }

  const supabase = createServerClient(supabaseUrl, supabaseAnonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll()
      },
      setAll(cookiesToSet) {
        for (const { name, value } of cookiesToSet) {
          request.cookies.set(name, value)
        }
        // Rebuild the response so it carries the mutated request cookies, then
        // write each rotated cookie as a `Set-Cookie` on the response.
        response = NextResponse.next({ request })
        for (const { name, value, options } of cookiesToSet) {
          response.cookies.set(name, value, options)
        }
      },
    },
  })

  // Trigger lazy session init / refresh. The result is intentionally unused:
  // the point is the token rotation written back through `setAll`, not a guard
  // decision (that stays in the layout). Do NOT add allow/deny logic here.
  await supabase.auth.getClaims()

  return response
}

/**
 * Scope the proxy away from static assets and Next internals so it never
 * interferes with the public allowlist semantics or static file serving. It
 * runs on page/navigation requests (where session refresh matters) and skips
 * `_next/static`, `_next/image`, the favicon and common static asset
 * extensions. Mirrors the official `@supabase/ssr` Next.js matcher.
 */
export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|avif|woff|woff2|ttf|otf)$).*)',
  ],
}
