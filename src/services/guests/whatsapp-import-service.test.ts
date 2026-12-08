import { beforeEach, describe, expect, it, vi } from 'vitest'
import { manageWhatsAppImport } from './whatsapp-import-service'
const mocks = vi.hoisted(() => ({ post: vi.fn() }))
vi.mock('@/lib/api', () => ({ apiPost: mocks.post }))
describe('WhatsApp import adapter contract', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.post.mockImplementation(async (_path, _body, options) => ({
      ok: true,
      data: options.parse({
        activeSessions: 0,
        expiresInSeconds: 86400,
        connectUrl: 'https://wa.me/972500000000',
      }),
    }))
  })
  it('uses the shared authenticated client with a non-retried mutation', async () => {
    expect(await manageWhatsAppImport('event-test', 'connect')).toMatchObject({
      ok: true,
      data: { activeSessions: 0, expiresInSeconds: 86400 },
    })
    expect(mocks.post).toHaveBeenCalledWith(
      '/api/greenapi/guest-import',
      { eventId: 'event-test', action: 'connect' },
      expect.objectContaining({ parse: expect.any(Function) }),
    )
  })
  it('rejects arbitrary redirect destinations, malformed responses and wrong expiry', async () => {
    await manageWhatsAppImport('event-test', 'connect')
    const parse = mocks.post.mock.calls[0]?.[2].parse
    for (const raw of [
      null,
      {},
      { activeSessions: '1' },
      { activeSessions: 0, connectUrl: 'https://example.com', expiresInSeconds: 86400 },
      {
        activeSessions: 0,
        connectUrl: 'https://wa.me/972500000000',
        expiresInSeconds: 1,
      },
    ])
      expect(() => parse(raw)).toThrow()
  })
  it('accepts the OTP-required response without exposing a chat link', async () => {
    mocks.post.mockImplementation(async (_path, _body, options) => ({
      ok: true,
      data: options.parse({ activeSessions: 0, requiresPhone: true }),
    }))
    expect(await manageWhatsAppImport('event-test', 'connect')).toEqual({
      ok: true,
      data: { activeSessions: 0, requiresPhone: true },
    })
  })
  it('accepts status/disconnect without a connection link', async () => {
    mocks.post.mockImplementation(async (_path, _body, options) => ({
      ok: true,
      data: options.parse({ activeSessions: 2 }),
    }))
    expect(await manageWhatsAppImport('event-test', 'status')).toEqual({
      ok: true,
      data: { activeSessions: 2 },
    })
  })
})
