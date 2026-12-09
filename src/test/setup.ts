import '@testing-library/jest-dom/vitest'

import { cleanup } from '@testing-library/react'
import * as axeMatchers from 'vitest-axe/matchers'
import { afterAll, afterEach, beforeAll, expect, vi } from 'vitest'

import { server } from './msw/server'

/**
 * Shared setup for the jsdom (component) Vitest project only. The node project
 * must NOT load this file: it pulls in RTL and jest-dom, which assume a DOM.
 *
 * - jest-dom matchers come from the import above.
 * - axe matcher (toHaveNoViolations) is registered here.
 * - MSW runs for the whole suite with onUnhandledRequest: 'error' so a stray
 *   network call fails the test instead of hitting the real network.
 */
expect.extend(axeMatchers)

beforeAll(() => {
  // jsdom has no layout engine; Radix observes checkbox dimensions in forms.
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  )
  server.listen({ onUnhandledRequest: 'error' })
})

afterEach(() => {
  server.resetHandlers()
  // Unmount React trees between tests so queries and effects do not leak.
  cleanup()
})

afterAll(() => {
  server.close()
  vi.unstubAllGlobals()
})
