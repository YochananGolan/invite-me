import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: './e2e',
  testMatch: 'guest-rsvp.spec.ts',
  outputDir: 'test-results/rsvp',
  workers: 1,
  timeout: 60000,
  use: { baseURL: 'http://localhost:3000', browserName: 'chromium', headless: true },
})
