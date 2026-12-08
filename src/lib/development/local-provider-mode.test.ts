import { afterEach, describe, expect, it, vi } from 'vitest'
import { isLocalProviderMockEnabled } from './local-provider-mode'

afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

describe('local provider mock gate', () => {
  it.each(['localhost', '127.0.0.1', '[::1]'])(
    'allows only an opted-in development browser at %s',
    (hostname) => {
      vi.stubEnv('NODE_ENV', 'development')
      vi.stubEnv('NEXT_PUBLIC_LOCAL_PROVIDER_MOCKS', 'true')
      vi.stubGlobal('window', { location: { hostname } })
      expect(isLocalProviderMockEnabled()).toBe(true)
    },
  )

  it.each(['production', 'test'])('stays off in %s even with the flag and localhost', (mode) => {
    vi.stubEnv('NODE_ENV', mode)
    vi.stubEnv('NEXT_PUBLIC_LOCAL_PROVIDER_MOCKS', 'true')
    vi.stubGlobal('window', { location: { hostname: 'localhost' } })
    expect(isLocalProviderMockEnabled()).toBe(false)
  })

  it.each(['meet-m.vercel.app', '192.168.1.2', 'localhost.example.com'])(
    'stays off at %s',
    (hostname) => {
      vi.stubEnv('NODE_ENV', 'development')
      vi.stubEnv('NEXT_PUBLIC_LOCAL_PROVIDER_MOCKS', 'true')
      vi.stubGlobal('window', { location: { hostname } })
      expect(isLocalProviderMockEnabled()).toBe(false)
    },
  )

  it('stays off without the explicit flag or browser', () => {
    vi.stubEnv('NODE_ENV', 'development')
    vi.stubEnv('NEXT_PUBLIC_LOCAL_PROVIDER_MOCKS', 'false')
    vi.stubGlobal('window', { location: { hostname: 'localhost' } })
    expect(isLocalProviderMockEnabled()).toBe(false)
    vi.stubEnv('NEXT_PUBLIC_LOCAL_PROVIDER_MOCKS', 'true')
    vi.stubGlobal('window', undefined)
    expect(isLocalProviderMockEnabled()).toBe(false)
  })
})
