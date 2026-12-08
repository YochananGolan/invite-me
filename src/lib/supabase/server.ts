import { createServerClient } from '@supabase/ssr'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'

/**
 * Server-side Supabase factories.
 *
 * Two distinct responsibilities live here and MUST NOT be conflated:
 *
 *  1. `createServiceRoleClient()` — SERVER-ONLY service-role client for the
 *     transferred Pages-Router data handlers (`src/pages/api/*`). It uses the
 *     service-role key and bypasses RLS; it has NO session.
 *  2. `createServerComponentClient()` — the App-Router SESSION reader. It uses
 *     the anon/public key and reads the `@supabase/ssr` cookie session set by
 *     the browser client (`browser.ts`) and refreshed by `src/proxy.ts`,
 *     so Server Components (and, through `server-auth-state.ts`, the M1-08 route
 *     guard) see the real logged-in user. It never touches the service-role key.
 *
 * NOTE: we deliberately do NOT use `import 'server-only'`. That package's guard
 * throws at runtime inside the Pages Router (`src/pages/api/*`), which is where
 * the service-role handlers live — it only works in the App Router's React
 * Server Component graph. Importing it here would make every service-role API
 * route return 500. Do not "fix" this back to `import 'server-only'`.
 *
 * The security guarantee (service-role key never reaches the browser bundle) is
 * preserved by two means instead: (a) the runtime guard below fail-fasts if this
 * module is ever evaluated in a browser context, and (b) the structural rule
 * that these factories are imported only from `src/pages/api/*`, server modules
 * and Server Components, never from client components.
 *
 * There is no legacy service-role module: in legacy the service-role client was
 * inlined per route, usually as `SERVICE_ROLE_KEY || ANON_KEY`. This factory
 * REQUIRES `SUPABASE_SERVICE_ROLE_KEY` and throws fast when it is missing —
 * intentionally dropping that `|| ANON` fallback for the data handlers so a
 * misconfigured environment fails at construction instead of silently
 * downgrading to anon privileges and returning RLS-filtered (wrong) data.
 */
if (typeof window !== 'undefined') {
  throw new Error(
    'src/lib/supabase/server.ts (service-role) must never be imported into client/browser code.',
  )
}

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL
const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY

export function createServiceRoleClient(): SupabaseClient {
  if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
    const missing = [
      !SUPABASE_URL && 'NEXT_PUBLIC_SUPABASE_URL',
      !SUPABASE_SERVICE_ROLE_KEY && 'SUPABASE_SERVICE_ROLE_KEY',
    ]
      .filter(Boolean)
      .join(', ')
    throw new Error(`Supabase service-role client misconfigured: missing ${missing}.`)
  }

  return createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  })
}

/**
 * App-Router Server-Component Supabase client bound to the request's cookie
 * session (`@supabase/ssr`). Reads the session from the `next/headers` cookie
 * store; writes (token rotation on `getUser()`/`getClaims()`) are best-effort
 * because a Server Component's cookie store is read-only during render — the
 * proxy (`src/proxy.ts`) is the authoritative writer that refreshes cookies on
 * navigation. The read-only `setAll` try/catch mirrors the official
 * `@supabase/ssr` Next.js guidance.
 *
 * Uses the anon/public key (NOT the service-role key): session reads run at the
 * end user's privilege, so RLS still applies.
 *
 * Async because Next 16's `cookies()` is async.
 */
export async function createServerComponentClient(): Promise<SupabaseClient> {
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
    const missing = [
      !SUPABASE_URL && 'NEXT_PUBLIC_SUPABASE_URL',
      !SUPABASE_ANON_KEY && 'NEXT_PUBLIC_SUPABASE_ANON_KEY',
    ]
      .filter(Boolean)
      .join(', ')
    throw new Error(`Supabase server-component client misconfigured: missing ${missing}.`)
  }

  // Imported lazily so this module stays importable from the Pages Router
  // (`src/pages/api/*`), where `next/headers` is not available. Only the
  // App-Router session reader needs it.
  const { cookies } = await import('next/headers')
  const cookieStore = await cookies()

  return createServerClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    cookies: {
      getAll() {
        return cookieStore.getAll()
      },
      setAll(cookiesToSet) {
        try {
          for (const { name, value, options } of cookiesToSet) {
            cookieStore.set(name, value, options)
          }
        } catch {
          // Server Components render with a read-only cookie store; the
          // middleware refreshes/rotates cookies instead. Safe to ignore.
        }
      },
    },
  })
}
