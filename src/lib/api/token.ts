import { getCurrentAccessToken } from '@/services/auth/auth-store'

/**
 * The ONLY access-token source the API client reads. Centralized so no adapter
 * or component hand-rolls an Authorization header.
 *
 * Wired (M1-06) to the single Supabase Auth session authority: the auth store
 * caches the current session access token synchronously and exposes it via
 * `getCurrentAccessToken()`. This stays synchronous on purpose — making it
 * async would ripple through the whole API client. We import only the plain,
 * framework-free accessor from the store (no React / `'use client'`), so this
 * module remains importable in the node Vitest project.
 *
 * The bearer is still attached ONLY to the trusted same-origin backend by the
 * client's trusted-target rule (see api-config.ts/api-client.ts); this function
 * just supplies the token value, never decides the target.
 */
export function getAccessToken(): string | null {
  return getCurrentAccessToken()
}
