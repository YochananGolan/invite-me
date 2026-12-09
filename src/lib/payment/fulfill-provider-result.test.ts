import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fulfillProviderResult } from './fulfill-provider-result'
import { parseLegacyTranzilaResult } from './legacy-tranzila-result'

const mocks = vi.hoisted(() => ({
  findPayment: vi.fn(),
  getCommittedStatus: vi.fn(),
  fulfill: vi.fn(),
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

const paymentId = 'f0d2d9cf-a42b-4efc-adc0-624f2f20bc8b'
const callback = { pdesc: paymentId, index: '123', Response: '000', sum: '49.00', currency: '1' }
const payment = {
  id: paymentId,
  status: 'pending',
  amount: 49,
  currency: '1',
  description: 'basic',
  transaction_data: { provider_terminal: 'test-terminal' },
}

function parse(fields: Partial<typeof callback> = {}) {
  const result = parseLegacyTranzilaResult({ ...callback, ...fields })
  if (!result) throw new Error('Expected a valid callback')
  return result
}

describe('legacy Tranzila fulfillment', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    mocks.findPayment.mockResolvedValue({ data: payment, error: null })
    mocks.fulfill.mockResolvedValue({ error: null })
    mocks.getCommittedStatus.mockResolvedValue({ data: { status: 'success' }, error: null })
  })

  it.each([
    ['basic', 49],
    ['addon:2', 198],
  ])('applies the saved %s package using the legacy callback', async (description, amount) => {
    mocks.findPayment.mockResolvedValue({ data: { ...payment, amount, description }, error: null })
    await expect(fulfillProviderResult(parse({ sum: amount.toFixed(2) }))).resolves.toBe('success')
    expect(mocks.fulfill).toHaveBeenCalledExactlyOnceWith(
      'fulfill_invitation_payment',
      expect.objectContaining({ p_payment: paymentId, p_paid: true, p_index: '123' }),
    )
  })

  it('leaves the purchase pending if the amount does not match the stored package', async () => {
    await expect(fulfillProviderResult(parse({ sum: '50.00' }))).resolves.toBe('pending')
    expect(mocks.fulfill).not.toHaveBeenCalled()
  })

  it('does not grant the package on a decline', async () => {
    mocks.getCommittedStatus.mockResolvedValue({ data: { status: 'failed' }, error: null })
    await expect(fulfillProviderResult(parse({ Response: '004' }))).resolves.toBe('failed')
    expect(mocks.fulfill).toHaveBeenCalledWith(
      'fulfill_invitation_payment',
      expect.objectContaining({ p_paid: false }),
    )
  })

  it('does not grant the package again on a repeated notification', async () => {
    mocks.findPayment.mockResolvedValue({ data: { ...payment, status: 'success' }, error: null })
    await expect(fulfillProviderResult(parse())).resolves.toBe('success')
    expect(mocks.fulfill).not.toHaveBeenCalled()
  })
})

describe('legacy callback validation', () => {
  it.each([
    ['response code', { Response: undefined }],
    ['operation index', { index: undefined }],
    ['purchase amount', { sum: '' }],
    ['expected currency', { currency: '2' }],
  ])('does not accept a callback without the %s', (_name, fields) => {
    expect(parseLegacyTranzilaResult({ ...callback, ...fields })).toBeNull()
  })
})
