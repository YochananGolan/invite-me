import { http, HttpResponse } from 'msw'
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest'

import { server } from '@/test/msw/server'
import { ApiErrorKind } from '@/lib/api'
import { authService } from './auth-service'

// Default base URL is same-origin (''), which resolves to a relative path that
// node fetch cannot dial. Point the backend base at a concrete origin so the
// adapters hit MSW while still exercising the real path templates.
beforeAll(() => {
  process.env.NEXT_PUBLIC_API_BASE_URL = 'http://backend.local'
  server.listen({ onUnhandledRequest: 'error' })
})
afterEach(() => server.resetHandlers())
afterAll(() => {
  server.close()
  delete process.env.NEXT_PUBLIC_API_BASE_URL
})

const BASE = 'http://backend.local'

describe('authService.login', () => {
  it('parses the success union shape (lookup-only, no tokenHash)', async () => {
    server.use(
      http.post(`${BASE}/api/auth/login`, () =>
        HttpResponse.json({
          success: true,
          exists: true,
          user: { id: 'u1', email: 'a@b.com' },
        }),
      ),
    )
    const result = await authService.login('a@b.com')
    expect(result.ok).toBe(true)
    if (result.ok && result.data.success) {
      expect(result.data.user.id).toBe('u1')
    }
  })

  it('parses the user_not_found failure union shape', async () => {
    server.use(
      http.post(`${BASE}/api/auth/login`, () =>
        HttpResponse.json({
          success: false,
          exists: false,
          code: 'user_not_found',
          message: 'nope',
        }),
      ),
    )
    const result = await authService.login('a@b.com')
    expect(result.ok).toBe(true)
    if (result.ok) {
      expect(result.data.success).toBe(false)
      if (!result.data.success) expect(result.data.code).toBe('user_not_found')
    }
  })

  it('maps a malformed body to kind:contract', async () => {
    server.use(http.post(`${BASE}/api/auth/login`, () => HttpResponse.json({ nope: 1 })))
    const result = await authService.login('a@b.com')
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.error.kind).toBe(ApiErrorKind.Contract)
  })
})

describe('authService.checkEmail', () => {
  it('parses a hit with a user', async () => {
    server.use(
      http.post(`${BASE}/api/auth/check-email`, () =>
        HttpResponse.json({ exists: true, user: { id: 'u1', email: 'a@b.com' } }),
      ),
    )
    const result = await authService.checkEmail('a@b.com')
    expect(result.ok).toBe(true)
    if (result.ok) {
      expect(result.data.exists).toBe(true)
      expect(result.data.user?.id).toBe('u1')
    }
  })

  it('parses a skipped miss', async () => {
    server.use(
      http.post(`${BASE}/api/auth/check-email`, () =>
        HttpResponse.json({ exists: false, skipped: true }),
      ),
    )
    const result = await authService.checkEmail('a@b.com')
    expect(result.ok).toBe(true)
    if (result.ok) expect(result.data.skipped).toBe(true)
  })
})

describe('authService.resetPassword', () => {
  it('returns ok on a 200', async () => {
    server.use(http.post(`${BASE}/api/auth/reset-password`, () => HttpResponse.json({ data: {} })))
    const result = await authService.resetPassword('a@b.com', 'https://app.example')
    expect(result.ok).toBe(true)
  })
})
