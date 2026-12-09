import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { checkoutService } from '@/services/payment/checkout-service'
import { messagingService } from '@/services/messaging/messaging-service'
import {
  completeLocalMockFlow,
  isLocalMockFlowComplete,
  startLocalMockCheckout,
  getLocalMockPaymentStatus,
  sendLocalMockSms,
  sendLocalMockWhatsApp,
} from './local-provider-mocks'

const mocks = vi.hoisted(() => ({
  getEvent: vi.fn(),
  updateEvent: vi.fn(),
  listGuests: vi.fn(),
  apiPost: vi.fn(),
  apiGet: vi.fn(),
}))
vi.mock('@/services/events/event-repository', () => ({
  eventRepository: { getEvent: mocks.getEvent, updateEvent: mocks.updateEvent },
}))
vi.mock('@/services/guests/guest-repository', () => ({
  guestRepository: { listGuestsForEvent: mocks.listGuests },
}))
vi.mock('@/lib/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/api')>()),
  apiPost: mocks.apiPost,
  apiGet: mocks.apiGet,
}))

const state = new Map<string, string>()
let event: {
  user_id: string
  selected_plan: string | null
  event_details: Record<string, unknown>
  status: string
  messages_sent_count: number
}

beforeEach(() => {
  vi.clearAllMocks()
  state.clear()
  vi.stubEnv('NODE_ENV', 'development')
  vi.stubEnv('NEXT_PUBLIC_LOCAL_PROVIDER_MOCKS', 'true')
  vi.stubGlobal('window', {
    location: { hostname: 'localhost' },
    localStorage: {
      getItem: (key: string) => state.get(key) ?? null,
      setItem: (key: string, value: string) => state.set(key, value),
      removeItem: (key: string) => state.delete(key),
    },
  })
  event = {
    user_id: 'test-owner',
    selected_plan: null,
    event_details: { existing: true },
    status: 'draft',
    messages_sent_count: 0,
  }
  mocks.getEvent.mockImplementation(async () => ({ ok: true, data: event }))
  mocks.updateEvent.mockImplementation(async (_id, patch) => {
    event = { ...event, ...patch }
    return { ok: true, data: event }
  })
  mocks.listGuests.mockResolvedValue({
    ok: true,
    data: [{ id: 'test-guest', phone: '0500000000' }],
  })
})
afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

describe('local provider mocks', () => {
  it('does not overwrite archived events or previously purchased packages', async () => {
    event.status = 'archived'
    expect(await startLocalMockCheckout('test-event', 'basic')).toMatchObject({ ok: false })
    event.status = 'draft'
    event.selected_plan = 'premium'
    expect(await startLocalMockCheckout('test-event', 'basic')).toMatchObject({ ok: false })
    expect(mocks.updateEvent).not.toHaveBeenCalled()
  })

  it('persists the package but keeps real checkout required and creates no payment request', async () => {
    expect(await startLocalMockCheckout('test-event', 'basic')).toEqual({
      ok: true,
      data: { mode: 'mock' },
    })
    expect(mocks.updateEvent).toHaveBeenCalledWith('test-event', {
      selected_plan: 'basic',
      allowed_guests: 50,
      event_details: {
        existing: true,
        checkout_required: true,
        local_mock_checkout: true,
        progress_step: 4,
      },
    })
    expect(await getLocalMockPaymentStatus('test-event')).toEqual({
      ok: true,
      data: { status: 'success', planId: 'basic', isMock: true },
    })
    expect(mocks.apiPost).not.toHaveBeenCalled()
    expect(mocks.apiGet).not.toHaveBeenCalled()
  })

  it('requires a local receipt and matching event owner/plan', async () => {
    expect(await getLocalMockPaymentStatus('test-event')).toMatchObject({
      data: { status: 'unpaid' },
    })
    await startLocalMockCheckout('test-event', 'basic')
    event.user_id = 'other-owner'
    expect(await getLocalMockPaymentStatus('test-event')).toMatchObject({
      data: { status: 'unpaid' },
    })
  })

  it('simulates SMS and WhatsApp without provider calls or real send-state writes', async () => {
    await startLocalMockCheckout('test-event', 'basic')
    mocks.updateEvent.mockClear()
    expect(completeLocalMockFlow('test-event')).toBe(false)
    expect(
      await sendLocalMockSms({
        eventId: 'test-event',
        guests: [{ id: 'test-guest', phone: '0500000000' }],
        message: 'Test',
      }),
    ).toMatchObject({ ok: true, data: { sent: 1, success: true } })
    expect(
      await sendLocalMockWhatsApp({
        eventId: 'test-event',
        guestIds: ['test-guest'],
      }),
    ).toMatchObject({ ok: true, data: { sent: 1, failed: [] } })
    expect(
      await sendLocalMockWhatsApp({
        eventId: 'test-event',
        guestIds: ['test-guest'],
      }),
    ).toMatchObject({ data: { sent: 0, skipped: 1 } })
    expect(completeLocalMockFlow('test-event')).toBe(true)
    expect(isLocalMockFlowComplete('test-event')).toBe(true)
    expect(mocks.updateEvent).not.toHaveBeenCalled()
    expect(mocks.apiPost).not.toHaveBeenCalled()
  })

  it('rejects guests outside the event and insufficient packages', async () => {
    await startLocalMockCheckout('test-event', 'basic')
    expect(
      await sendLocalMockWhatsApp({
        eventId: 'test-event',
        guestIds: ['foreign-guest'],
      }),
    ).toMatchObject({ ok: false })
    mocks.listGuests.mockResolvedValue({
      ok: true,
      data: Array.from({ length: 51 }, (_, id) => ({ id: String(id), phone: '0500000000' })),
    })
    mocks.updateEvent.mockClear()
    expect(await startLocalMockCheckout('test-event', 'basic')).toMatchObject({ ok: false })
    expect(mocks.updateEvent).not.toHaveBeenCalled()
  })

  it('does not invent success when saving the package fails', async () => {
    mocks.updateEvent.mockResolvedValue({ ok: false, error: { kind: 'auth', message: 'Denied' } })
    expect(await startLocalMockCheckout('test-event', 'basic')).toMatchObject({ ok: false })
    expect(await getLocalMockPaymentStatus('test-event')).toMatchObject({
      data: { status: 'unpaid' },
    })
  })

  it('keeps production on the original HTTP adapters even if the flag is true', async () => {
    vi.stubEnv('NODE_ENV', 'production')
    const realResult = { ok: false, error: { kind: 'http', message: 'Not configured' } }
    mocks.apiPost.mockResolvedValue(realResult)
    mocks.apiGet.mockResolvedValue(realResult)
    await checkoutService.start('test-event', 'basic')
    await checkoutService.status('test-event')
    await messagingService.sendSms({ eventId: 'test-event', guests: [], message: 'Test' })
    await messagingService.sendWhatsAppEventInvite({ eventId: 'test-event' })
    expect(mocks.apiPost.mock.calls.map((call) => call[0])).toEqual([
      '/api/tranzila/handshake',
      '/api/send-sms',
      '/api/whatsapp/send-event-invite',
    ])
    expect(mocks.apiGet).not.toHaveBeenCalled()
    expect(mocks.getEvent).toHaveBeenCalledWith('test-event')
    expect(mocks.updateEvent).not.toHaveBeenCalled()
    expect(completeLocalMockFlow('test-event')).toBe(false)
  })
})
