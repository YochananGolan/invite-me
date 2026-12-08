import { defineConfig, devices } from '@playwright/test'

/** Geometry smoke for intermediate widths; visual sign-off stays with the owner. */
export default defineConfig({
  testDir: './e2e',
  testMatch: 'responsive-layout.spec.ts',
  reporter: 'list',
  webServer: {
    command: 'node ../../node_modules/next/dist/bin/next dev --webpack -p 3105',
    url: 'http://localhost:3105',
    reuseExistingServer: true,
    timeout: 120_000,
  },
  use: {
    baseURL: process.env.PLAYWRIGHT_BASE_URL ?? 'http://localhost:3105',
    trace: 'off',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
})
