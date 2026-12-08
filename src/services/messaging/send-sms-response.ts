/**
 * Response for `POST /api/send-sms` (api-map discrepancy #3 — richer than the
 * prose map). `results`/`errors` carry provider-shaped entries kept
 * intentionally loose; the frontend reads the summary counters.
 */
export interface SendSmsResponse {
  readonly success: boolean
  readonly sent: number
  readonly failed: number
  readonly skippedDuplicates: number
  readonly results: ReadonlyArray<unknown>
  readonly errors: ReadonlyArray<unknown>
  readonly updatedMessagesSentCount: number | null
}
