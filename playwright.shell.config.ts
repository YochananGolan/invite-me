import { defineConfig, devices } from '@playwright/test'

/**
 * Dedicated Playwright config for the AppShell RESPONSIVE verification.
 *
 * It targets a dev server the operator starts manually on port 3102
 * (`npm run dev -- -p 3102`) and NEVER touches port 3000 (the owner's server)
 * or 3101 (the auth-preview config), so there is no `webServer` block here.
 * This also sidesteps the Windows WDAC native-binary wall that can block the
 * production `next build` the default smoke config uses. Run with:
 *   npx playwright test --config playwright.shell.config.ts
 */
export default defineConfig({
  testDir: './e2e',
  testMatch: 'shell-responsive.spec.ts',
  fullyParallel: true,
  retries: 0,
  reporter: 'list',
  use: {
    baseURL: 'http://localhost:3102',
    trace: 'off',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
})
