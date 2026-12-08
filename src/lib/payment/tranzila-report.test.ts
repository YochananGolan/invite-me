import { createHmac } from 'node:crypto'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { verifyTranzilaTransaction } from './tranzila-report'

const orderId = 'ef8ef8f2-12ee-4010-8191-37b7aaa535ed'
const lookup = { terminal: 'test-terminal', index: 123, orderId, amount: 49 }
const row = {
  index: 123,
  user_defined_1: orderId,
  tranmode: 'A',
  amount: 49,
  currency: '1',
  processor_response_code: '000',
  authorization_number: 1234,
}

describe('Tranzila transaction report', () => {
  const request = vi.fn()

  beforeEach(() => {
    request.mockReset()
    vi.stubGlobal('fetch', request)
    vi.stubEnv('TRANZILA_REPORT_API_KEY', 'mock-app-key')
    vi.stubEnv('TRANZILA_REPORT_API_SECRET', 'mock-secret')
    vi.stubEnv('TRANZILA_REPORT_ORDER_SLOT', '1')
  })

  afterEach(() => {
    vi.unstubAllEnvs()
    vi.unstubAllGlobals()
  })

  it('verifies an approved charge for this order with a signed server request', async () => {
    request.mockResolvedValue(Response.json({ transactions: [row] }))
    await expect(verifyTranzilaTransaction(lookup)).resolves.toEqual({
      approved: true,
      responseCode: '000',
      confirmationCode: '1234',
    })

    const [url, options] = request.mock.calls[0]!
    expect(url).toBe('https://report.tranzila.com/v1/transaction')
    expect(JSON.parse(options.body)).toEqual({
      terminal_name: 'test-terminal',
      transaction_index: 123,
    })
    const headers = new Headers(options.headers)
    const time = headers.get('X-tranzila-api-request-time')
    const nonce = headers.get('X-tranzila-api-nonce')
    expect(nonce).toMatch(/^[0-9a-f]{80}$/)
    expect(headers.get('X-tranzila-api-access-token')).toBe(
      createHmac('sha256', 'mock-secret' + time + nonce)
        .update('mock-app-key')
        .digest('hex'),
    )
  })

  it.each([
    ['another order', { user_defined_1: 'other-order' }],
    ['another index', { index: 124 }],
    ['another amount', { amount: 149 }],
    ['another currency', { currency: '2' }],
    ['an authorization without debit', { tranmode: 'V' }],
    ['an absent response', { processor_response_code: undefined }],
  ])('leaves the payment unconfirmed for %s', async (_reason, otherFields) => {
    request.mockResolvedValue(Response.json({ transactions: [{ ...row, ...otherFields }] }))
    await expect(verifyTranzilaTransaction(lookup)).resolves.toBeNull()
  })

  it('reports a decline only when the matching operation has an explicit decline code', async () => {
    request.mockResolvedValue(
      Response.json({ transactions: [{ ...row, processor_response_code: '004' }] }),
    )
    await expect(verifyTranzilaTransaction(lookup)).resolves.toMatchObject({ approved: false })
  })

  it('leaves the payment unconfirmed while the report is unavailable', async () => {
    request.mockResolvedValue(new Response(null, { status: 503 }))
    await expect(verifyTranzilaTransaction(lookup)).resolves.toBeNull()
  })
})
