import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { NextApiRequest, NextApiResponse } from 'next'
import handler from '@/pages/api/contact'
const mocks = vi.hoisted(() => ({ create: vi.fn(), send: vi.fn() }))
vi.mock('nodemailer', () => ({ default: { createTransport: mocks.create } }))
function response() {
  const res = { status: vi.fn(), json: vi.fn() }
  res.status.mockReturnValue(res)
  return res as unknown as NextApiResponse
}
const request = (
  body: unknown = { name: 'Test User', email: 'sender@example.test', message: 'Test message' },
) => ({ method: 'POST', body }) as NextApiRequest
beforeEach(() => {
  vi.resetAllMocks()
  vi.stubEnv('EMAIL_HOST', 'smtp.example.test')
  vi.stubEnv('EMAIL_USER', 'service@example.test')
  vi.stubEnv('EMAIL_PASS', 'test-only-password')
  vi.stubEnv('EMAIL_PORT', '465')
  vi.stubEnv('CONTACT_TO', 'inbox@example.test')
  mocks.create.mockReturnValue({ sendMail: mocks.send })
  mocks.send.mockResolvedValue({})
})
afterEach(() => {
  vi.unstubAllEnvs()
  vi.restoreAllMocks()
})
describe('contact SMTP boundary', () => {
  it('reports success only after the configured mail transport accepts the message', async () => {
    const res = response()
    await handler(request(), res)
    expect(mocks.send).toHaveBeenCalledWith(
      expect.objectContaining({
        to: 'inbox@example.test',
        replyTo: 'sender@example.test',
        text: expect.stringContaining('Test message'),
      }),
    )
    expect(res.status).toHaveBeenCalledWith(200)
    expect(res.json).toHaveBeenCalledWith({ success: true })
  })
  it('fails explicitly when SMTP is unconfigured without attempting delivery', async () => {
    vi.stubEnv('EMAIL_HOST', '')
    const res = response()
    await handler(request(), res)
    expect(res.status).toHaveBeenCalledWith(503)
    expect(mocks.create).not.toHaveBeenCalled()
  })
  it('returns a failure when the transport rejects the request', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    mocks.send.mockRejectedValue({ code: 'ECONNREFUSED' })
    const res = response()
    await handler(request(), res)
    expect(res.status).toHaveBeenCalledWith(500)
    expect(res.json).not.toHaveBeenCalledWith({ success: true })
  })
  it('validates input before constructing a mail transport', async () => {
    const res = response()
    await handler(request({ name: 'Test', email: 'invalid', message: 'Test' }), res)
    expect(res.status).toHaveBeenCalledWith(400)
    expect(mocks.create).not.toHaveBeenCalled()
  })
})
