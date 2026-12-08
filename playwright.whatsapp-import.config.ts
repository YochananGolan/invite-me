import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: './e2e',
  testMatch: 'whatsapp-import.spec.ts',
  outputDir: 'test-results/whatsapp-import',
  workers: 1,
  timeout: 60000,
  use: { baseURL: 'http://localhost:3117', browserName: 'chromium', headless: true },
  webServer: {
    command: 'node node_modules/next/dist/bin/next dev --webpack --port 3117',
    url: 'http://localhost:3117',
    reuseExistingServer: false,
    timeout: 120000,
    env: { WHATSAPP_GUEST_IMPORT_ENABLED: 'false', WHATSAPP_GUEST_IMPORT_REPLIES_ENABLED: 'false' },
  },
})
