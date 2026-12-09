import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { NextApiRequest, NextApiResponse } from 'next'
import { manageImport, receiveImport } from './handlers'
import { sendNextImportReply } from './reply-worker'
const mocks = vi.hoisted(() => ({ rpc: vi.fn(), user: vi.fn(), send: vi.fn(), event: vi.fn() }))
vi.mock('@/lib/supabase/server', () => {
  const query = {
    select: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    in: vi.fn().mockReturnThis(),
    maybeSingle: mocks.event,
  }
  return { createServiceRoleClient: () => ({ rpc: mocks.rpc, from: () => query }) }
})
vi.mock('@/lib/supabase/anon-server', () => ({
  createAnonServerClient: () => ({ auth: { getUser: mocks.user } }),
}))
vi.mock('@/lib/whatsappClient', () => ({
  getWhatsAppProvider: () => 'greenapi',
  sendWhatsAppTextMessage: mocks.send,
}))
function response(): NextApiResponse {
  const res = { status: vi.fn(), json: vi.fn(), end: vi.fn(), setHeader: vi.fn() }
  res.status.mockReturnValue(res)
  return res as unknown as NextApiResponse
}
function request(body: unknown = {}, authorization = 'Bearer test-secret'): NextApiRequest {
  return { method: 'POST', body, headers: { authorization }, query: {} } as NextApiRequest
}
const message = {
  typeWebhook: 'incomingMessageReceived',
  idMessage: 'test-1',
  timestamp: 1000,
  instanceData: { idInstance: '1000000001' },
  senderData: { chatId: '972500000001@c.us', sender: '972500000001@c.us' },
  messageData: {
    typeMessage: 'textMessage',
    textMessageData: { textMessage: '3' },
  },
}
describe('WhatsApp import API boundary', () => {
  beforeEach(() => {
    vi.stubEnv('WHATSAPP_GUEST_IMPORT_ENABLED', 'true')
    vi.stubEnv('WHATSAPP_GUEST_IMPORT_REPLIES_ENABLED', 'false')
    vi.stubEnv('GREENAPI_ID_INSTANCE', '1000000001')
    vi.stubEnv('GREENAPI_URL', 'https://api.green-api.com')
    vi.stubEnv('GREENAPI_TOKEN', 'test-token')
    vi.stubEnv('GREENAPI_WEBHOOK_SECRET', 'test-secret')
    vi.stubEnv('WHATSAPP_IMPORT_BOT_PHONE', '972500000000')
    vi.clearAllMocks()
    mocks.rpc.mockResolvedValue({ data: { activeSessions: 0 }, error: null })
    mocks.event.mockResolvedValue({ data: { event_details: { date: '2099-12-12' } }, error: null })
    mocks.user.mockResolvedValue({
      data: {
        user: {
          id: 'test-owner',
          phone: '972500000001',
          phone_confirmed_at: '2026-01-01T00:00:00Z',
        },
      },
      error: null,
    })
  })
  afterEach(() => vi.unstubAllEnvs())
  it('acknowledges status events and disabled intake without creating a provider retry backlog', async () => {
    const res = response()
    await receiveImport(request({ ...message, typeWebhook: 'outgoingMessageStatus' }), res)
    expect(res.status).toHaveBeenCalledWith(200)
    vi.stubEnv('WHATSAPP_GUEST_IMPORT_ENABLED', 'false')
    await receiveImport(request(message), res)
    expect(res.json).toHaveBeenLastCalledWith({ received: true, ignored: true })
    expect(mocks.rpc).not.toHaveBeenCalled()
    expect(mocks.send).not.toHaveBeenCalled()
  })
  it('fails closed with absent or invalid webhook authentication without logging payloads', async () => {
    const res = response()
    await receiveImport(request(message, 'Bearer wrong'), res)
    expect(res.status).toHaveBeenCalledWith(401)
    expect(mocks.rpc).not.toHaveBeenCalled()
    vi.stubEnv('GREENAPI_WEBHOOK_SECRET', '')
    await receiveImport(request(message), res)
    expect(mocks.rpc).not.toHaveBeenCalled()
  })
  it('uses the real webhook sender and acknowledges only committed operations without sending', async () => {
    const res = response()
    await receiveImport(request(message), res)
    expect(mocks.rpc).toHaveBeenCalledWith(
      'wa_import_receive',
      expect.objectContaining({
        p_command: { kind: 'table', value: '3' },
        p_sender: '972500000001@c.us',
      }),
    )
    expect(res.status).toHaveBeenCalledWith(200)
    expect(mocks.send).not.toHaveBeenCalled()
  })
  it('returns a retryable failure on database errors and never sends a confirmation', async () => {
    mocks.rpc.mockResolvedValue({ error: { message: 'database failure' } })
    const res = response()
    await receiveImport(request(message), res)
    expect(res.status).toHaveBeenCalledWith(503)
    expect(mocks.send).not.toHaveBeenCalled()
  })
  it('requires user authorization and delegates ownership to the restricted RPC', async () => {
    const body = { eventId: '00000000-0000-4000-8000-000000000001', action: 'connect' },
      res = response()
    await manageImport(request(body, ''), res)
    expect(res.status).toHaveBeenCalledWith(401)
    await manageImport(request(body), res)
    expect(mocks.rpc).toHaveBeenCalledWith(
      'wa_import_bind_phone',
      expect.objectContaining({
        p_owner: 'test-owner',
        p_event: body.eventId,
        p_sender: '972500000001@c.us',
      }),
    )
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        connectUrl: 'https://wa.me/972500000000',
        expiresInSeconds: 86400,
      }),
    )
  })
  it('ignores retired CONNECT links instead of allowing them to change the binding', async () => {
    const res = response()
    await receiveImport(
      request({
        ...message,
        messageData: {
          typeMessage: 'textMessage',
          textMessageData: { textMessage: 'CONNECT ' + 'a'.repeat(48) },
        },
      }),
      res,
    )
    expect(res.json).toHaveBeenCalledWith({ received: true, ignored: true })
    expect(mocks.rpc).not.toHaveBeenCalled()
  })
  it.each([
    {},
    { phone: '972500000001' },
    { user_metadata: { phone: '972500000001', phone_confirmed_at: '2026-01-01' } },
  ])('requires OTP when Auth has no confirmed phone: %j', async (attributes) => {
    mocks.user.mockResolvedValue({
      data: { user: { id: 'test-owner', ...attributes } },
      error: null,
    })
    const res = response()
    await manageImport(
      request({
        eventId: '00000000-0000-4000-8000-000000000001',
        action: 'connect',
        phone: '972500000009',
      }),
      res,
    )
    expect(mocks.rpc).toHaveBeenCalledWith(
      'wa_import_manage',
      expect.objectContaining({ p_action: 'status', p_owner: 'test-owner' }),
    )
    expect(res.json).toHaveBeenCalledWith({ activeSessions: 0, requiresPhone: true })
    expect(mocks.send).not.toHaveBeenCalled()
  })
  it('rejects a binding when the ownership RPC denies access', async () => {
    mocks.rpc.mockResolvedValue({ error: { code: '42501' } })
    const res = response()
    await manageImport(
      request({ eventId: '00000000-0000-4000-8000-000000000001', action: 'connect' }),
      res,
    )
    expect(res.status).toHaveBeenCalledWith(403)
    expect(mocks.send).not.toHaveBeenCalled()
  })
  it('does not send replies unless separately enabled; claims before a single redacted attempt', async () => {
    expect(await sendNextImportReply()).toBe(false)
    expect(mocks.send).not.toHaveBeenCalled()
    vi.stubEnv('WHATSAPP_GUEST_IMPORT_REPLIES_ENABLED', 'true')
    mocks.rpc
      .mockResolvedValueOnce({
        data: {
          messageId: 'm',
          sender: '972500000001@c.us',
          result: { code: 'table', table: '12' },
        },
        error: null,
      })
      .mockResolvedValueOnce({ error: null })
    mocks.send.mockResolvedValue({ ok: false, status: 'timeout' })
    await sendNextImportReply()
    expect(mocks.send).toHaveBeenCalledOnce()
    expect(mocks.send).toHaveBeenCalledWith(
      expect.objectContaining({ singleAttempt: true, redactLogs: true }),
    )
    expect(mocks.rpc).toHaveBeenLastCalledWith(
      'wa_import_finish_reply',
      expect.objectContaining({ p_provider_id: null }),
    )
  })
})
