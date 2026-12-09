import { expect, test } from '@playwright/test'

/**
 * One smoke spec that proves the app boots end to end:
 * - the style-guide page renders inside the RTL Hebrew document shell, and
 * - the Pages Router API serves the health probe.
 *
 * Deliberately minimal — broader behavior is covered by Vitest component tests;
 * E2E stays a thin boot/wiring check.
 */
test('style-guide renders inside the RTL Hebrew shell', async ({ page }) => {
  await page.goto('/style-guide')

  const html = page.locator('html')
  await expect(html).toHaveAttribute('lang', 'he')
  await expect(html).toHaveAttribute('dir', 'rtl')

  await expect(page.getByRole('heading', { name: /Style Guide/ })).toBeVisible()
})

test('GET /api/health returns 200 with status ok', async ({ request }) => {
  const response = await request.get('/api/health')

  expect(response.status()).toBe(200)
  await expect(response.json()).resolves.toMatchObject({ status: 'ok' })
})
