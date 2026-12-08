import { defineConfig, devices } from '@playwright/test'

/**
 * Dedicated Playwright config for the auth-screens VISUAL verification.
 *
 * It targets a dev server the operator starts manually on port 3101
 * (`npm run dev -- -p 3101`) and NEVER touches port 3000 (the owner's server),
 * so there is no `webServer` block here. It also sidesteps the Windows WDAC
 * native-binary wall that can block the production `next build` used by the
 * default smoke config. Run with:
 *   npx playwright test --config playwright.auth-preview.config.ts
 */
export default defineConfig({
  testDir: './e2e',
  testMatch: 'auth-preview.spec.ts',
  fullyParallel: true,
  retries: 0,
  reporter: 'list',
  use: {
    baseURL: 'http://localhost:3101',
    trace: 'off',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
})
