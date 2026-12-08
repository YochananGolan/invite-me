/**
 * Discriminated, machine-distinguishable API error.
 *
 * Every failure the frontend API client can produce is normalized into this
 * shape so components/stores can branch on `kind` and show the user a safe,
 * localized message instead of leaking raw fetch/HTTP noise. Raw fetch errors
 * (TypeError, AbortError) and non-2xx responses never reach callers unmapped.
 *
 * This is a contract type (issue #4: "contract errors are machine-
 * distinguishable and shown to the user"). Do not throw these — the client
 * returns them inside an `ApiResult<T>` (see result.ts).
 */

export const ApiErrorKind = {
  /** fetch rejected before an HTTP response (DNS, offline, CORS reject). */
  Network: 'network',
  /** aborted by the client timeout (AbortController). */
  Timeout: 'timeout',
  /** an HTTP response arrived with a non-2xx status (not 401/403). */
  Http: 'http',
  /** 2xx but body missing / not JSON / failed the per-endpoint shape guard. */
  Contract: 'contract',
  /** 401/403 — a specialization of `http`, surfaced distinctly for auth UX. */
  Auth: 'auth',
  /** anything not classifiable above. */
  Unknown: 'unknown',
} as const

export type ApiErrorKind = (typeof ApiErrorKind)[keyof typeof ApiErrorKind]

export interface ApiError {
  /** machine-distinguishable failure class. */
  readonly kind: ApiErrorKind
  /** human-facing, safe message (never contains tokens/secrets). */
  readonly message: string
  /** HTTP status — present for kind 'http' | 'auth'. */
  readonly status?: number
  /** machine code parsed from the body when present (e.g. 'user_not_found'). */
  readonly code?: string
  /** optional raw payload for logging — never rendered raw to users. */
  readonly details?: unknown
}
