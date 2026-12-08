import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fulfillProviderResult, getTranzilaPaymentReference } from './fulfill-provider-result'

const mocks = vi.hoisted(() => ({
  findPayment: vi.fn(),
  getCommittedStatus: vi.fn(),
  fulfill: vi.fn(),
  verify: vi.fn(),
}))

vi.mock('../supabase/server', () => ({
  createServiceRoleClient: () => ({
    from: () => ({
      select: () => ({
        eq: () => ({
          maybeSingle: mocks.findPayment,
          single: mocks.getCommittedStatus,
        }),
      }),
    }),
    rpc: mocks.fulfill,
  }),
}))

vi.mock('./tranzila-report', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./tranzila-report')>()),
  verifyTranzilaTransaction: mocks.verify,
}))

const paymentId = 'f0d2d9cf-a42b-4efc-adc0-624f2f20bc8b'
const reference = { paymentId, index: 123 }
const payment = {
  id: paymentId,
  status: 'pending',
  amount: 49,
  description: 'basic',
  transaction_data: { provider_terminal: 'test-terminal' },
}

describe('payment fulfillment', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    mocks.findPayment.mockResolvedValue({ data: payment, error: null })
    mocks.fulfill.mockResolvedValue({ error: null })
    mocks.getCommittedStatus.mockResolvedValue({ data: { status: 'success' }, error: null })
  })

  it.each([
    ['basic', 49],
    ['addon:2', 198],
  ])('applies the saved %s package after provider verification', async (description, amount) => {
    mocks.findPayment.mockResolvedValue({ data: { ...payment, amount, description }, error: null })
    mocks.verify.mockResolvedValue({ approved: true, responseCode: '000', confirmationCode: '999' })
    await expect(fulfillProviderResult(reference)).resolves.toBe('success')
    expect(mocks.verify).toHaveBeenCalledWith({
      orderId: paymentId,
      index: 123,
      terminal: 'test-terminal',
      amount,
    })
    expect(mocks.fulfill).toHaveBeenCalledExactlyOnceWith(
      'fulfill_invitation_payment',
      expect.objectContaining({ p_payment: paymentId, p_paid: true, p_index: '123' }),
    )
  })

  it('keeps an unconfirmed payment pending and can process its later confirmation', async () => {
    mocks.verify.mockResolvedValueOnce(null)
    await expect(fulfillProviderResult(reference)).resolves.toBe('pending')
    expect(mocks.fulfill).not.toHaveBeenCalled()
    mocks.verify.mockResolvedValueOnce({
      approved: true,
      responseCode: '000',
      confirmationCode: '999',
    })
    await expect(fulfillProviderResult(reference)).resolves.toBe('success')
    expect(mocks.fulfill).toHaveBeenCalledTimes(1)
  })

  it('does not grant a package on a verified decline', async () => {
    mocks.verify.mockResolvedValue({ approved: false, responseCode: '004', confirmationCode: null })
    mocks.getCommittedStatus.mockResolvedValue({ data: { status: 'failed' }, error: null })
    await expect(fulfillProviderResult(reference)).resolves.toBe('failed')
    expect(mocks.fulfill).toHaveBeenCalledWith(
      'fulfill_invitation_payment',
      expect.objectContaining({ p_paid: false }),
    )
  })

  it('returns the persisted result for a repeat notification without applying it again', async () => {
    mocks.findPayment.mockResolvedValue({ data: { ...payment, status: 'success' }, error: null })
    await expect(fulfillProviderResult(reference)).resolves.toBe('success')
    expect(mocks.fulfill).not.toHaveBeenCalled()
  })

  it('uses only the references from the callback and waits if the transaction index is absent', async () => {
    const callback = getTranzilaPaymentReference({ pdesc: paymentId, Response: '000' })
    expect(callback).toEqual({ paymentId, index: null })
    if (!callback) throw new Error('Expected a payment reference')
    await expect(fulfillProviderResult(callback)).resolves.toBe('pending')
    expect(mocks.verify).not.toHaveBeenCalled()
    expect(mocks.fulfill).not.toHaveBeenCalled()
  })
})
