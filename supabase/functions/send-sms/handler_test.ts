import assert from 'node:assert/strict'
import { Webhook } from 'standardwebhooks'
import { createSendSmsHandler } from './handler.ts'

const secret = 'c3ludGhldGljLXRlc3QtaG9vay1zZWNyZXQ='
const webhook = new Webhook(secret)
const apiKey = 'synthetic-api-key'
const otp = '012345'
const currentPhone = '972500000001'
const newPhone = '+972500000002'
const payload = { user: { phone: currentPhone }, sms: { phone: newPhone, otp } }

function signedRequest(event: unknown, time = new Date(), replacement?: string): Request {
  const body = JSON.stringify(event)
  const id = 'evt_sms_test'
  return new Request('https://example.test/functions/v1/send-sms', {
    method: 'POST',
    headers: {
      'webhook-id': id,
      'webhook-timestamp': String(Math.floor(time.getTime() / 1000)),
      'webhook-signature': webhook.sign(id, time, body),
    },
    body: replacement ?? body,
  })
}

function setup(send: typeof fetch) {
  return createSendSmsHandler(
    { hookSecret: `v1,whsec_${secret}`, apiKey, sender: { sms_sending_profile_id: 42 } },
    send,
  )
}

Deno.test(
  'sends one operational SMS to the signed destination, including on phone change',
  async () => {
    for (const phone of [newPhone, currentPhone]) {
      let sends = 0
      const handler = setup((input, options) => {
        sends++
        assert.equal(input, 'https://webapi.mymarketing.co.il/api/smscampaign/OperationalMessage')
        assert.equal(options?.method, 'POST')
        assert.equal(new Headers(options?.headers).get('authorization'), apiKey)
        assert.equal(options?.redirect, 'error')
        assert.ok(options?.signal)
        assert.equal(typeof options?.body, 'string')
        assert.deepEqual(JSON.parse(String(options?.body)), {
          details: {
            name: 'Meet-M Login SMS',
            sms_sending_profile_id: 42,
            content: `קוד האימות שלך ל-Meet-M: ${otp}`,
            can_unsubscribe: false,
          },
          scheduling: { send_now: true },
          mobiles: [{ phone_number: phone.replace(/^\+/, '') }],
        })
        return Promise.resolve(new Response(null, { status: 201 }))
      })

      const response = await handler(signedRequest({ ...payload, sms: { phone, otp } }))

      assert.equal(response.status, 200)
      assert.deepEqual(await response.json(), {})
      assert.equal(sends, 1)
    }
  },
)

Deno.test(
  'rejects unsigned, tampered and expired requests without calling ActiveTrail',
  async () => {
    const handler = setup(() => assert.fail('unexpected SMS'))
    const requests = [
      new Request('https://example.test', { method: 'POST', body: JSON.stringify(payload) }),
      signedRequest(
        payload,
        new Date(),
        JSON.stringify({ ...payload, sms: { phone: newPhone, otp: '654321' } }),
      ),
      signedRequest(payload, new Date(Date.now() - 10 * 60 * 1000)),
    ]
    for (const request of requests) {
      assert.equal((await handler(request)).status, 401)
    }
  },
)

Deno.test(
  'rejects malformed codes and recipients without falling back to the account phone',
  async () => {
    const handler = setup(() => assert.fail('unexpected SMS'))
    for (const sms of [
      { otp },
      { phone: '+12025550123', otp },
      { phone: newPhone, otp: '12345' },
    ]) {
      assert.equal((await handler(signedRequest({ ...payload, sms }))).status, 400)
    }
  },
)

Deno.test('sanitizes provider rejection and timeout without retrying the send', async () => {
  for (const fail of [
    () => Promise.resolve(new Response(`private provider response ${otp}`, { status: 429 })),
    () => Promise.reject(new DOMException(`private timeout ${otp}`, 'TimeoutError')),
  ]) {
    let sends = 0
    const handler = setup(() => {
      sends++
      return fail()
    })

    const response = await handler(signedRequest(payload))

    assert.equal(response.status, 502)
    assert.equal(response.headers.get('retry-after'), null)
    assert.deepEqual(await response.json(), {
      error: { http_code: 502, message: 'Could not send the SMS verification code.' },
    })
    assert.equal(sends, 1)
  }
})
