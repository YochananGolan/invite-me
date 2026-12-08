/**
 * Response for `POST /api/auth/reset-password` (mirrors the transferred route).
 * On success the route returns `{ data }` from Supabase; the frontend only
 * needs to know the request succeeded, so `data` is kept opaque.
 */
export interface ResetPasswordResponse {
  readonly data: unknown
}
