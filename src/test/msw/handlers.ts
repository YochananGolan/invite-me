import type { RequestHandler } from 'msw'

/**
 * MSW request handlers for the test suite.
 *
 * This skeleton deliberately defines NO handlers. The Vitest setup starts the
 * server with `onUnhandledRequest: 'error'`, so any network call a test makes
 * without an explicit handler fails loudly — tests never hit the real network,
 * providers or Supabase. Add handlers here for each feature as its endpoints
 * are integrated.
 *
 * Only the Node-side server (`server.ts`) is wired for now. A browser worker
 * (`browser.ts`) is not needed until a test actually drives a browser through
 * MSW; add it then.
 */
export const handlers: RequestHandler[] = []
