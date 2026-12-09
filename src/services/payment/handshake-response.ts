/**
 * Response for `POST /api/tranzila/handshake` (api-map discrepancy #6).
 * `token` is an alias of `thtk` for the iframe form; `sum` is the string form
 * of `amount`. `mock` is true when the test terminal returned a mock token.
 */
export interface CreateHandshakeResponse {
  readonly success: true
  readonly thtk: string
  readonly token: string
  readonly amount: number
  readonly sum: string
  readonly mock?: boolean
}
