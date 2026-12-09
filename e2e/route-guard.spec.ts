import { expect, test } from '@playwright/test'

/**
 * M1-08 server-side route-guard E2E (run via playwright.route-guard.config.ts
 * on PORT 3103 — never port 3000, the owner's dev server).
 *
 * HONESTY CAVEAT: a full live Supabase-session → guarded-page round-trip is a
 * MANUAL owner verification step. Under M1-06 the session is
 * browser/localStorage-backed, so there is no server auth cookie to drive a
 * logged-in SSR render yet (SSR cookie persistence is out of M1-08 scope). This
 * spec therefore verifies the UNAUTHENTICATED behavior — the half that is fully
 * live now — plus the regression that the dev style-guide is NOT guarded.
 * Automated session-present coverage is the mocked-boundary Vitest suite
 * (src/lib/routing/*.test.ts), NOT a live logged-in browser.
 */

test('unauthenticated request to a guarded route lands on /', async ({ page }) => {
  // No auth cookie is set, so the (protected) layout must redirect to `/`.
  await page.goto('/dashboard')

  // The guard redirects server-side; the final URL is the site root.
  await expect(page).toHaveURL(/\/$/)
  expect(new URL(page.url()).pathname).toBe('/')
})

test('dev /style-guide is NOT guarded and renders in the RTL Hebrew shell', async ({ page }) => {
  // Regression: the style-guide must stay OUTSIDE the guarded group so this
  // unauthenticated request renders instead of redirecting.
  await page.goto('/style-guide')

  await expect(page).toHaveURL(/\/style-guide$/)

  const html = page.locator('html')
  await expect(html).toHaveAttribute('lang', 'he')
  await expect(html).toHaveAttribute('dir', 'rtl')
  await expect(page.getByRole('heading', { name: /Style Guide/ })).toBeVisible()
})

test('public guest RSVP route is NOT guarded with no session', async ({ page }) => {
  // The top-level guest route must be reachable with no organizer session.
  await page.goto('/evt-smoke/guest-smoke')

  await expect(page).toHaveURL(/\/evt-smoke\/guest-smoke$/)
  await expect(page.getByRole('heading', { name: 'אישור הגעה' })).toBeVisible()
})
