/** Request body for `POST /api/auth/reset-password`. */
export interface ResetPasswordRequest {
  readonly email: string
  /** optional allowlisted redirect target appended with `/reset-password`. */
  readonly redirectTo?: string
}
