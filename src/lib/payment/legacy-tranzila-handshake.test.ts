import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import handshake from '../../pages/api/tranzila/handshake'

const mocks = vi.hoisted(() => ({
  event: vi.fn(),
  createPayment: vi.fn(),
  updateEvent: vi.fn(),
  readiness: vi.fn(),
  request: vi.fn(),
}))

vi.mock('../supabase/anon-server', () => ({
  createAnonServerClient: () => ({
    auth: { getUser: () => ({ data: { user: { id: 'owner' } }, error: null }) },
  }),
}))

vi.mock('../supabase/server', () => ({
  createServiceRoleClient: () => ({
    rpc: mocks.readiness,
    from: (table: string) => {
      if (table === 'events') {
        return {
          select: () => ({ eq: () => ({ eq: () => ({ maybeSingle: mocks.event }) }) }),
          update: () => ({ eq: () => ({ eq: mocks.updateEvent }) }),
        }
      }
      if (table === 'invited_guests') return { select: () => ({ eq: () => ({ count: 4 }) }) }
      return { insert: () => ({ select: () => ({ single: mocks.createPayment }) }) }
    },
  }),
}))

describe('legacy checkout start', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    vi.stubGlobal('fetch', mocks.request)
    vi.stubEnv('TRANZILA_TERMINAL_NAME', 'test-terminal')
    vi.stubEnv('TRANZILA_TERMINAL_PASSWORD', 'synthetic-password')
    vi.stubEnv('PAYMENT_TEST_MODE', 'false')
    vi.stubEnv('TRANZILA_REPORT_API_KEY', undefined)
    vi.stubEnv('TRANZILA_REPORT_API_SECRET', undefined)
    vi.stubEnv('TRANZILA_REPORT_ORDER_SLOT', undefined)
    mocks.createPayment.mockResolvedValue({ data: { id: 'purchase-id' } })
    mocks.updateEvent.mockResolvedValue({ error: null })
    mocks.readiness.mockResolvedValue({ data: true })
    mocks.request.mockResolvedValue(Response.json({ thtk: 'synthetic-token' }))
  })

  afterEach(() => {
    vi.unstubAllEnvs()
    vi.unstubAllGlobals()
  })

  it.each([
    ['basic', null, 0, '49.00'],
    ['addon', 'basic', 50, '99.00'],
  ])(
    'opens %s on the existing terminal without Reports API settings',
    async (planId, selected, guests, amount) => {
      mocks.event.mockResolvedValue({
        data: { id: 'event', selected_plan: selected, allowed_guests: guests, event_details: {} },
      })
      const res = { setHeader: vi.fn(), status: vi.fn().mockReturnThis(), json: vi.fn() }
      await handshake(
        {
          method: 'POST',
          headers: { authorization: 'Bearer test' },
          body: { eventId: 'event', planId },
        },
        res,
      )

      expect(res.status).toHaveBeenCalledWith(200)
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({ amount, paymentId: 'purchase-id' }),
      )
      expect(mocks.readiness).toHaveBeenCalledExactlyOnceWith('invitation_billing_ready')
      const url = mocks.request.mock.calls[0]?.[0] as URL
      expect(url.origin).toBe('https://api.tranzila.com')
      expect(url.pathname).toBe('/v1/handshake/create')
      expect(url.searchParams.get('sum')).toBe(amount)
    },
  )
})
