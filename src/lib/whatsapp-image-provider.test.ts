import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

beforeEach(() => {
  vi.resetModules()
  vi.stubEnv('WHATSAPP_TEST_MODE', 'false')
  vi.stubEnv('GREENAPI_URL', 'https://api.green-api.com')
  vi.stubEnv('GREENAPI_ID_INSTANCE', '1000000001')
  vi.stubEnv('GREENAPI_TOKEN', 'synthetic-token')
})
afterEach(() => {
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
  vi.restoreAllMocks()
})

describe('WhatsApp image provider payload', () => {
  it('uses the Meta image payload when Green API is not configured', async () => {
    vi.stubEnv('GREENAPI_URL', '')
    vi.stubEnv('GREENAPI_ID_INSTANCE', '')
    vi.stubEnv('GREENAPI_TOKEN', '')
    vi.stubEnv('META_WHATSAPP_PHONE_NUMBER_ID', 'synthetic-phone-id')
    vi.stubEnv('META_WHATSAPP_ACCESS_TOKEN', 'synthetic-meta-token')
    const request = vi
      .fn()
      .mockResolvedValue(
        new Response(JSON.stringify({ messages: [{ id: 'meta-image-test' }] }), { status: 200 }),
      )
    vi.stubGlobal('fetch', request)
    const { sendWhatsAppImageMessage } = await import('./whatsappClient')
    const result = await sendWhatsAppImageMessage({
      to: '0500000001',
      body: 'Test RSVP',
      imageUrl: 'https://storage.example.test/preview.jpg',
      redactLogs: true,
    })
    expect(result).toMatchObject({ ok: true, providerMessageId: 'meta-image-test' })
    expect(JSON.parse(request.mock.calls[0]?.[1].body)).toEqual({
      messaging_product: 'whatsapp',
      to: '972500000001',
      type: 'image',
      image: { link: 'https://storage.example.test/preview.jpg', caption: 'Test RSVP' },
    })
  })
  it('returns a provider rejection without switching to a text send', async () => {
    const request = vi
      .fn()
      .mockResolvedValue(
        new Response(JSON.stringify({ message: 'Synthetic quota rejection' }), { status: 466 }),
      )
    vi.stubGlobal('fetch', request)
    const { sendWhatsAppImageMessage } = await import('./whatsappClient')
    expect(
      await sendWhatsAppImageMessage({
        to: '0500000001',
        body: 'Test',
        imageUrl: 'https://storage.example.test/preview.jpg',
        singleAttempt: true,
        redactLogs: true,
      }),
    ).toMatchObject({ ok: false, status: 466 })
    expect(request).toHaveBeenCalledOnce()
  })
  it('uses SendFileByUrl with caption and accepts only a returned message ID', async () => {
    const request = vi
      .fn()
      .mockResolvedValue(new Response(JSON.stringify({ idMessage: 'image-test' }), { status: 200 }))
    vi.stubGlobal('fetch', request)
    const { sendWhatsAppImageMessage } = await import('./whatsappClient')
    const result = await sendWhatsAppImageMessage({
      to: '0500000001',
      body: 'Test RSVP link',
      imageUrl: 'https://storage.example.test/preview.jpg',
      redactLogs: true,
      singleAttempt: true,
    })
    expect(result).toMatchObject({
      ok: true,
      providerMessageId: 'image-test',
      deliveryState: 'queued',
    })
    expect(request).toHaveBeenCalledOnce()
    const [url, options] = request.mock.calls[0] ?? []
    expect(url).toContain('/sendFileByUrl/')
    expect(JSON.parse(options.body)).toEqual({
      chatId: '972500000001@c.us',
      urlFile: 'https://storage.example.test/preview.jpg',
      fileName: 'invitation.jpg',
      caption: 'Test RSVP link',
    })
  })
  it('does not treat HTTP 200 without an ID as a successful image send', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('{}', { status: 200 })))
    const { sendWhatsAppImageMessage } = await import('./whatsappClient')
    expect(
      await sendWhatsAppImageMessage({
        to: '0500000001',
        body: 'Test',
        imageUrl: 'https://storage.example.test/preview.jpg',
        redactLogs: true,
      }),
    ).toMatchObject({ ok: false, status: 'greenapi_invalid_response' })
  })
  it.each(['', 'javascript:alert(1)'])(
    'rejects invalid image URLs before making a request: %s',
    async (imageUrl) => {
      const request = vi.fn()
      vi.stubGlobal('fetch', request)
      const { sendWhatsAppImageMessage } = await import('./whatsappClient')
      expect(
        await sendWhatsAppImageMessage({ to: '0500000001', body: 'Test', imageUrl }),
      ).toMatchObject({ ok: false, status: 'invalid_image' })
      expect(request).not.toHaveBeenCalled()
    },
  )
  it('rejects overlong captions before making a request', async () => {
    const request = vi.fn()
    vi.stubGlobal('fetch', request)
    const { sendWhatsAppImageMessage } = await import('./whatsappClient')
    expect(
      await sendWhatsAppImageMessage({
        to: '0500000001',
        body: 'x'.repeat(1025),
        imageUrl: 'https://storage.example.test/preview.jpg',
      }),
    ).toMatchObject({ ok: false, status: 'invalid_image' })
    expect(request).not.toHaveBeenCalled()
  })
  it('keeps ordinary bot replies on the text endpoint', async () => {
    const request = vi
      .fn()
      .mockResolvedValue(new Response(JSON.stringify({ idMessage: 'text-test' }), { status: 200 }))
    vi.stubGlobal('fetch', request)
    const { sendWhatsAppTextMessage } = await import('./whatsappClient')
    await sendWhatsAppTextMessage({ to: '0500000001', body: 'Test reply', redactLogs: true })
    expect(request.mock.calls[0]?.[0]).toContain('/sendMessage/')
  })
})
