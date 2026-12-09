import { afterEach, describe, expect, it, vi } from 'vitest'
describe('WhatsApp import provider send safety', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.unstubAllEnvs()
    vi.restoreAllMocks()
    vi.resetModules()
  })
  it('uses one attempt and does not log contacts, token or provider response', async () => {
    vi.stubEnv('GREENAPI_URL', 'https://api.green-api.com')
    vi.stubEnv('GREENAPI_ID_INSTANCE', '1000000001')
    vi.stubEnv('GREENAPI_TOKEN', 'synthetic-token')
    const request = vi
      .fn()
      .mockResolvedValue(
        new Response(JSON.stringify({ message: 'synthetic response' }), { status: 503 }),
      )
    vi.stubGlobal('fetch', request)
    const log = vi.spyOn(console, 'log'),
      warn = vi.spyOn(console, 'warn')
    const { sendWhatsAppTextMessage } = await import('@/lib/whatsappClient')
    const result = await sendWhatsAppTextMessage({
      to: '972500000001',
      body: 'synthetic message',
      singleAttempt: true,
      redactLogs: true,
    })
    expect(result.ok).toBe(false)
    expect(request).toHaveBeenCalledOnce()
    expect(log).not.toHaveBeenCalled()
    expect(warn).not.toHaveBeenCalled()
  })
})
