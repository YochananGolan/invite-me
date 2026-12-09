import { defineConfig, devices } from '@playwright/test'

/**
 * Dedicated Playwright config for the marketing-pages PIXEL-PERFECT visual
 * verification (Figma: management-tools 791-5058/791-5230, prices
 * 795-6916/795-7089, guides 805-7986/805-8256, contact 808-8784/808-8962).
 *
 * It targets a dev server the OPERATOR starts manually on port 3105
 * (`npm run dev -- -p 3105`) — mirroring playwright.nav.config.ts. There is
 * deliberately NO `webServer` block:
 *   - port 3000 is the owner's dev server and must NEVER be touched;
 *   - a `webServer` running `next build`/`next start` would hit the documented
 *     Windows WDAC native-binary wall and the worktree's node_modules
 *     provisioning constraint, so the server is left to the operator.
 *
 * Run (after `npm run dev -- -p 3105` is reachable):
 *   npx playwright test --config playwright.marketing.config.ts --update-snapshots  # first run: create baselines
 *   npx playwright test --config playwright.marketing.config.ts                     # re-run: must be 0 diffs over tolerance
 *
 * The spec both ASSERTS each page's region structure (landmark/role/aria-label,
 * fails loudly on regressions) and captures a section screenshot
 * (`toHaveScreenshot`) per page x breakpoint for comparison against the Figma
 * frame regions.
 */
export default defineConfig({
  testDir: './e2e',
  testMatch: ['marketing-visual.spec.ts', 'template-selection.spec.ts'],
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
