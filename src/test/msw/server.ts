import { setupServer } from 'msw/node'

import { handlers } from './handlers'

/**
 * Node-side MSW server shared by every Vitest suite. The setup file
 * (src/test/setup.ts) controls its lifecycle: listen before all tests,
 * resetHandlers after each, close after all.
 */
export const server = setupServer(...handlers)
