/**
 * Response for `POST /api/auth/check-email` (mirrors the transferred route).
 *
 * The route returns a 200 in every branch; the union below captures the three
 * observed shapes:
 *  - a hit: `{ exists: true, user? }`
 *  - a clean miss: `{ exists: false }`
 *  - a config/RPC skip: `{ exists: false, skipped: true, error? }`
 */
export interface CheckEmailUser {
  readonly id: string
  readonly email: string | null
}

export interface CheckEmailResponse {
  readonly exists: boolean
  /** present only on a hit when a user record was resolved. */
  readonly user?: CheckEmailUser
  /** true when the check was skipped (missing Supabase config or RPC error). */
  readonly skipped?: boolean
  /** diagnostic message when `skipped` is true. */
  readonly error?: string
}
