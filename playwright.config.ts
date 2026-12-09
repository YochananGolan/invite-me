import { defineConfig, devices } from '@playwright/test'

/**
 * Minimal Playwright smoke config — the CI `e2e` job runs this via
 * `npm run test:e2e`. It builds and starts the real Next app once and runs ONLY
 * the Chromium smoke spec.
 *
 * `testMatch` is pinned to `smoke.spec.ts` on purpose: every other spec in
 * `e2e/` has its own dedicated config (nav / marketing / auth-preview /
 * route-guard / shell). In particular the pixel-diff VISUAL specs
 * (`nav-visual`, `marketing-visual`) carry win32-generated `toHaveScreenshot`
 * baselines that do NOT match the Linux CI runner's font rendering, so running
 * them here would fail CI on antialiasing noise. They stay out of the CI gate
 * and are run against their own configs (locally / on demand). Without this
 * pin, `testDir: './e2e'` would collect ALL specs and the visual ones would
 * red-light CI.
 *
 * Vitest only collects `src/**`, so the `e2e/` specs never run under Vitest and
 * vice versa.
 */
export default defineConfig({
  testDir: './e2e',
  testMatch: 'smoke.spec.ts',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  // One local retry absorbs the cold-start race: on a fresh `next build &&
  // next start`, the App Router root answers (satisfying webServer.url) before
  // a Pages Router API route has been JIT-compiled, so the very first
  // /api/health hit can transiently 500. A warm retry is deterministic. This
  // smoke is a documented local command, not a CI gate.
  retries: 1,
  reporter: 'list',
  use: {
    baseURL: 'http://localhost:3000',
    trace: 'on-first-retry',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
  webServer: {
    command: 'npm run build && npm run start',
    url: 'http://localhost:3000',
    reuseExistingServer: !process.env.CI,
    // The production build + cold start can be slow on the first run.
    timeout: 180_000,
  },
})
