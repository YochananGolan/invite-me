/**
 * Single-authority session state model (M1-06).
 *
 * Supabase Auth is the ONE source of session truth; this module defines the
 * explicit state machine the auth store exposes. States are a `const` object +
 * union type:
 *   initialising | signedOut | authenticating | signedIn | error
 *
 * Identity (`AuthUser`) is derived ONLY from the Supabase session user — never
 * from a legacy localStorage `user_id`/`user_email`. The removal of that second
 * identity source is the one documented deviation from "1:1 with legacy"
 * (docs/auth-map.md §9).
 */

/** Explicit session lifecycle states — the state machine, no magic strings. */
export const AuthStatus = {
  /** Store has not yet resolved the restored session (do NOT redirect yet). */
  Initialising: 'initialising',
  /** No active Supabase session. */
  SignedOut: 'signedOut',
  /** An auth action (sign-in/sign-up/reset) is in flight. */
  Authenticating: 'authenticating',
  /** A valid Supabase session is active. */
  SignedIn: 'signedIn',
  /** The last auth action failed; `error` carries a safe message. */
  Error: 'error',
} as const

export type AuthStatus = (typeof AuthStatus)[keyof typeof AuthStatus]

/**
 * The authenticated identity. Sourced ONLY from the Supabase session user:
 * `id` is the Supabase auth UUID, `email` the session email (may be null for
 * identities without an email). This is the sole identity the app trusts.
 */
export interface AuthUser {
  readonly id: string
  readonly email: string | null
}

/**
 * The snapshot a consumer reads from the single auth store. A future route
 * guard (M1-08) consumes this: it can wait on `Initialising` so it never
 * flashes/redirects before the session resolves.
 */
export interface AuthState {
  readonly status: AuthStatus
  /** present only when `status === SignedIn`. */
  readonly user: AuthUser | null
  /** safe, user-facing message when `status === Error`; never a token. */
  readonly error: string | null
}

/** Convenience guard: is the session resolved to a signed-in identity? */
export function isSignedIn(state: AuthState): boolean {
  return state.status === AuthStatus.SignedIn && state.user !== null
}
