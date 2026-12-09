import { defineConfig, devices } from '@playwright/test'

/**
 * Dedicated Playwright config for the unified-nav PIXEL-PERFECT visual
 * verification (Figma desktop 791-5077, mobile public 791-337, mobile app
 * 791-461).
 *
 * By default it targets a dev server the OPERATOR starts manually on port 3105
 * (`npm run dev -- -p 3105`). `PLAYWRIGHT_BASE_URL` may explicitly point it at
 * another already-running local server. There is deliberately NO `webServer`
 * block:
 *   - the test runner never starts or stops the owner's server on port 3000;
 *   - a `webServer` running `next build`/`next start` would hit the documented
 *     Windows WDAC native-binary wall and the worktree's node_modules
 *     provisioning constraint, so the server is left to the operator.
 *
 * Run (after `npm run dev -- -p 3105` is reachable):
 *   npx playwright test --config playwright.nav.config.ts
 *
 * The spec both ASSERTS the nav structure (fails loudly on regressions) and
 * captures section-by-section screenshots under e2e/__screenshots__/nav/ for
 * manual comparison against the Figma frames.
 */
export default defineConfig({
  testDir: './e2e',
  testMatch: 'nav-visual.spec.ts',
  fullyParallel: true,
  retries: 0,
  reporter: 'list',
  use: {
    baseURL: process.env.PLAYWRIGHT_BASE_URL ?? 'http://localhost:3105',
    trace: 'off',
  },
  projects: [
    {
      name: 'Desktop Chrome',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
})
