import { apiPost } from '@/lib/api'
import type { ApiResult } from '@/lib/api'
import type { CreateHandshakeRequest } from './handshake-request'
import type { CreateHandshakeResponse } from './handshake-response'

/**
 * Thin typed adapter over the Tranzila handshake endpoint. The frontend only
 * ever creates a handshake through its own backend; the `notify`/`success`/
 * `failure` callbacks are server-to-server and intentionally not modeled.
 */

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function parseHandshake(raw: unknown): CreateHandshakeResponse {
  if (
    !isRecord(raw) ||
    raw.success !== true ||
    typeof raw.thtk !== 'string' ||
    typeof raw.token !== 'string' ||
    typeof raw.amount !== 'number' ||
    typeof raw.sum !== 'string'
  ) {
    throw new Error('Expected { success: true, thtk, token, amount, sum }.')
  }
  return {
    success: true,
    thtk: raw.thtk,
    token: raw.token,
    amount: raw.amount,
    sum: raw.sum,
    mock: typeof raw.mock === 'boolean' ? raw.mock : undefined,
  }
}

export const paymentService = {
  createHandshake(amount: number): Promise<ApiResult<CreateHandshakeResponse>> {
    const body: CreateHandshakeRequest = { amount }
    // Mutation, no idempotency key → never auto-retried after a timeout.
    return apiPost<CreateHandshakeResponse>('/api/tranzila/handshake', body, {
      parse: parseHandshake,
    })
  },
}
