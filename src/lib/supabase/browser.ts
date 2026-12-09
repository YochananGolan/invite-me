import { createBrowserClient } from '@supabase/ssr'
import { type SupabaseClient } from '@supabase/supabase-js'

/**
 * Browser (anon/public) Supabase client — the client-session factory.
 *
 * Replaces the legacy `lib/supabaseClient.js`, which was anon/browser-only and
 * logged `console.error` then continued with empty strings when env was missing.
 * Here we fail fast instead: a misconfigured public URL / anon key surfaces at
 * construction rather than producing a dead client that silently fails every
 * request.
 *
 * SESSION STORAGE (M1-06 ↔ M1-08 seam): the session now persists in COOKIES
 * (server-readable) via `@supabase/ssr`'s `createBrowserClient`, replacing the
 * previous localStorage-only `sb-auth` model. `@supabase/ssr` writes the token
 * to the chunked `sb-<project-ref>-auth-token(.N)` cookie (base64url) and
 * auto-refreshes it, so a Server Component / the M1-08 route guard can read the
 * same session via `next/headers` `cookies()`. This changes only WHERE the
 * token lives (cookie, not localStorage); it does NOT introduce a second source
 * of truth — identity still comes ONLY from the Supabase session, never from a
 * legacy localStorage `user_id`/`user_email`.
 *
 * The supabase-js `auth` option object (`autoRefreshToken`, `persistSession`,
 * `detectSessionInUrl`, `storageKey: 'sb-auth'`) is intentionally dropped:
 * those belong to the supabase-js localStorage model, whereas `@supabase/ssr`
 * owns cookie naming/refresh. The factory signature and return type stay
 * unchanged so the auth store, `use-auth`, `token.ts` and their tests are not
 * touched by this change.
 */
const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL
const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY

let browserClient: SupabaseClient | null = null

export function getBrowserSupabaseClient(): SupabaseClient {
  if (browserClient) return browserClient

  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
    const missing = [
      !SUPABASE_URL && 'NEXT_PUBLIC_SUPABASE_URL',
      !SUPABASE_ANON_KEY && 'NEXT_PUBLIC_SUPABASE_ANON_KEY',
    ]
      .filter(Boolean)
      .join(', ')
    throw new Error(`Supabase browser client misconfigured: missing ${missing}.`)
  }

  // `createBrowserClient` persists the session to cookies (server-readable) and
  // auto-refreshes it. In the browser it uses `document.cookie` by default; no
  // explicit cookie adapter is needed here (the server/middleware supply their
  // own adapter bound to `next/headers`).
  browserClient = createBrowserClient(SUPABASE_URL, SUPABASE_ANON_KEY)

  return browserClient
}
