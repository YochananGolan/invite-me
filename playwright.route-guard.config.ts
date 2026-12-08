import { defineConfig, devices } from '@playwright/test'

/**
 * Playwright config for the M1-08 route-guard E2E, isolated on PORT 3103.
 *
 * Why a separate config + port: the owner's dev server owns port 3000, and the
 * default smoke config (`playwright.config.ts`) targets 3000. This guard run
 * builds and starts the real Next app on 3103 so it never touches 3000, and the
 * server is stopped when the run finishes (Playwright tears down `webServer`).
 *
 * It runs ONLY the guard spec (`e2e/route-guard.spec.ts`). The honesty caveat:
 * a full live Supabase-session → guarded-page round-trip is a MANUAL owner step
 * (sessions are browser/localStorage-backed until SSR cookie persistence lands,
 * which is out of M1-08 scope). This E2E asserts the UNAUTHENTICATED path
 * (no session → redirect to `/`) plus the regression that the dev `/style-guide`
 * is NOT guarded — NOT a logged-in round-trip.
 *
 * Local prod build note (tech steering): this Windows host enforces WDAC and
 * can block unsigned native `.node` binaries, so `next build` may fail locally.
 * Linux CI is the authoritative full build; if the local build is blocked, that
 * is recorded in the verification doc rather than claimed as a pass.
 */
const PORT = 3103
const BASE_URL = `http://localhost:${PORT}`

export default defineConfig({
  testDir: './e2e',
  testMatch: /route-guard\.spec\.ts/,
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: 1,
  reporter: 'list',
  use: {
    baseURL: BASE_URL,
    trace: 'on-first-retry',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
  webServer: {
    command: `npm run build && npm run start -- --port ${PORT}`,
    url: BASE_URL,
    reuseExistingServer: !process.env.CI,
    timeout: 180_000,
  },
})
