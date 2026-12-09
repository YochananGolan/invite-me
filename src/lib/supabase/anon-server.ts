import { createClient, type SupabaseClient } from '@supabase/supabase-js'

/**
 * Server-side anon Supabase factory — no session persistence.
 *
 * For server handlers that must stay at ANON privilege (not service-role): the
 * `tranzila/notify` module-level client, the WhatsApp handler's bearer-auth
 * `authClient`, and the auth handlers' anon `else` branches. These must NOT use
 * `browser.ts` (that is client-only, with a persisted browser session) and must
 * NOT use `server.ts` (that would silently escalate them to service-role and
 * bypass the RLS they currently run under).
 *
 * Optional per-request headers (e.g. a forwarded `Authorization: Bearer` token)
 * can be supplied so the client acts as the end user for RLS, mirroring the
 * legacy bearer-forwarding auth clients.
 *
 * NOTE: like `server.ts`, we do NOT use `import 'server-only'` here — that guard
 * throws inside the Pages Router (`src/pages/api/*`), where this factory's
 * callers live. The runtime guard below enforces the server-only boundary
 * instead; the client session factory for the browser is `browser.ts`.
 */
if (typeof window !== 'undefined') {
  throw new Error(
    'src/lib/supabase/anon-server.ts must never be imported into client/browser code; use browser.ts in the browser.',
  )
}

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL
const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY

export function createAnonServerClient(headers?: Record<string, string>): SupabaseClient {
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
    const missing = [
      !SUPABASE_URL && 'NEXT_PUBLIC_SUPABASE_URL',
      !SUPABASE_ANON_KEY && 'NEXT_PUBLIC_SUPABASE_ANON_KEY',
    ]
      .filter(Boolean)
      .join(', ')
    throw new Error(`Supabase anon server client misconfigured: missing ${missing}.`)
  }

  return createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
    ...(headers ? { global: { headers } } : {}),
  })
}
