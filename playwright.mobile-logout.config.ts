import { defineConfig, devices } from '@playwright/test'

/**
 * Dedicated Playwright config for the MOBILE LOGOUT verification.
 *
 * Mirrors playwright.shell.config.ts: it targets a dev server the operator
 * starts manually on port 3102 (`npm run dev -- -p 3102`) and NEVER touches
 * port 3000 (the owner's server), so there is no `webServer` block. This also
 * sidesteps the Windows WDAC native-binary wall that can block a production
 * `next build`. Run with:
 *   npx playwright test --config playwright.mobile-logout.config.ts
 */
export default defineConfig({
  testDir: './e2e',
  testMatch: 'mobile-logout.spec.ts',
  fullyParallel: true,
  retries: 0,
  reporter: 'list',
  use: {
    baseURL: 'http://localhost:3102',
    trace: 'off',
  },
  projects: [
    {
      // Chromium engine (installed locally); the spec forces the 390x844 mobile
      // viewport via page.setViewportSize so the mobile bar (<md) is rendered.
      name: 'mobile-chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
})
