/**
 * Response for `POST /api/auth/login` (mirrors the transferred route).
 *
 * The route returns 200 for both the found and not-found cases with distinct
 * shapes, so the type is a discriminated union on `success`.
 *
 * NOTE (email-auth parity, owner decision D1(a)): `/api/auth/login` is now a
 * lookup-only existence check — it returns whether the email is registered and
 * no longer mints a magic-link token. The browser sends the real magic-link
 * email via `supabase.auth.signInWithOtp` (see `auth-store.ts` signInWithEmail),
 * so there is no `tokenHash` in the success shape anymore.
 */
export interface LoginUser {
  readonly id: string
  readonly email: string | null
}

export interface LoginSuccessResponse {
  readonly success: true
  readonly exists: true
  readonly user: LoginUser
}

export interface LoginNotFoundResponse {
  readonly success: false
  readonly exists: false
  readonly code: 'user_not_found'
  readonly message: string
}

export type LoginResponse = LoginSuccessResponse | LoginNotFoundResponse
