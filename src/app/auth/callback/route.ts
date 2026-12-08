import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'
import { NextResponse } from 'next/server'

import { GUARD_REDIRECT_TARGET } from '@/lib/routing/public-paths'

/**
 * OAuth code-exchange landing (the server half of the Google sign-in flow).
 *
 * The browser client (`src/services/auth/auth-store.ts` → `signInWithGoogle`)
 * starts Supabase's PKCE flow and redirects the user to Google with
 * `redirectTo=${origin}/auth/callback?next=/dashboard`. Google sends the user
 * back here with a `code`; we exchange it for a session and persist the session
 * cookies, then redirect to the sanitized `next` destination.
 *
 * COOKIE STRATEGY: we build
 * `createServerClient` DIRECTLY over this Route Handler's writable `cookies()`
 * store instead of reusing `createServerComponentClient()` from
 * `src/lib/supabase/server.ts`. That factory wraps its `setAll` in a
 * `try/catch {}` that SILENTLY swallows write failures (correct for a
 * read-only Server-Component render, where `src/proxy.ts` is the authoritative
 * writer). Here the Set-Cookie MUST reach the browser or the exchanged session
 * is lost, so we use a non-swallowing `setAll`. Anon/public key only — never
 * the service-role key — matching the browser/server session clients.
 *
 * `force-dynamic` because the handler reads/writes cookies and must never be
 * statically optimized.
 */
export const dynamic = 'force-dynamic'

/**
 * Accept `next` only when it is a safe, same-origin relative path: it must
 * start with a single `/` and NOT be protocol-relative (`//` or `/\`), which
 * `new URL(next, origin)` would otherwise resolve to a foreign origin. Anything
 * else falls back to `/dashboard`. (Hardened form of the Supabase doc guard.)
 */
function sanitizeNext(next: string | null): string {
  const fallback = '/dashboard'
  if (!next) return fallback
  if (!next.startsWith('/')) return fallback
  if (next.startsWith('//') || next.startsWith('/\\')) return fallback
  return next
}

/** Home with a flag the landing reads to show a "sign-in failed" toast. */
function homeWithAuthError(origin: string): NextResponse {
  const target = new URL(GUARD_REDIRECT_TARGET, origin)
  target.searchParams.set('authError', '1')
  return NextResponse.redirect(target)
}

export async function GET(request: Request): Promise<NextResponse> {
  const url = new URL(request.url)
  const code = url.searchParams.get('code')
  const next = sanitizeNext(url.searchParams.get('next'))

  // The provider can bounce the user back with an explicit error instead of a
  // code (most commonly `access_denied` when the user cancels on Google's
  // screen). A deliberate cancel is NOT a failure — send home quietly, no toast.
  const providerError = url.searchParams.get('error')
  if (providerError) {
    if (providerError === 'access_denied') {
      return NextResponse.redirect(new URL(GUARD_REDIRECT_TARGET, url.origin))
    }
    // Any other provider error → surface a failure toast on the landing.
    return homeWithAuthError(url.origin)
  }

  // No code and no error → nothing to exchange; treat as a failed/stale return.
  if (!code) {
    return homeWithAuthError(url.origin)
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  if (!supabaseUrl || !supabaseAnonKey) {
    return homeWithAuthError(url.origin)
  }

  const cookieStore = await cookies()
  const supabase = createServerClient(supabaseUrl, supabaseAnonKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll()
      },
      setAll(cookiesToSet) {
        // A Route Handler's cookie store IS writable — do NOT swallow failures
        // here (unlike the Server-Component reader): the session cookies must
        // reach the browser or the exchanged session is lost.
        for (const { name, value, options } of cookiesToSet) {
          cookieStore.set(name, value, options)
        }
      },
    },
  })

  const { error } = await supabase.auth.exchangeCodeForSession(code)
  if (error) {
    // The code was present but the exchange failed (expired/replayed code,
    // provider hiccup) — surface a failure toast on the landing.
    return homeWithAuthError(url.origin)
  }

  return NextResponse.redirect(new URL(next, url.origin))
}
