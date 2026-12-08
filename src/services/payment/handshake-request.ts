/**
 * Request for `POST /api/tranzila/handshake`. The backend validates a positive
 * amount, talks to Tranzila (or returns a mock for the test terminal), and
 * returns a handshake token. The frontend NEVER calls Tranzila directly, and
 * the server-side `notify`/`success`/`failure` callbacks are NOT modeled here.
 */
export interface CreateHandshakeRequest {
  readonly amount: number
}
