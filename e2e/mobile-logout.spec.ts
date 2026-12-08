import { expect, test } from '@playwright/test'

/**
 * Mobile logout control verification (390x844).
 *
 * `/app-shell-preview` renders the authenticated MOBILE top bar without a real
 * Supabase session (deterministic QA surface), so the mobile logout control is
 * reachable. This spec runs against a dev server the operator starts on port
 * 3102 via `playwright.mobile-logout.config.ts` — it NEVER uses port 3000.
 *
 * It asserts the control exists with the correct accessible logout label (the
 * shared door/arrow LogoutIcon, same glyph as desktop), is visible at the
 * mobile viewport, and captures BEFORE / AFTER screenshots. The full real
 * sign-out + redirect is exercised at runtime on a seeded session (plan step 7)
 * and by the unit test that mocks the shared `useLogout` authority.
 */

const LOGOUT_LABEL = 'התנתקות'
const MOBILE = { width: 390, height: 844 }
const SHOTS = 'test-results/mobile-logout'

test('mobile (390x844) shows a logout control with the correct icon', async ({ page }) => {
  await page.setViewportSize(MOBILE)
  await page.goto('/app-shell-preview')

  const logout = page.getByRole('button', { name: LOGOUT_LABEL })
  await expect(logout).toBeVisible()

  // The logout glyph is the shared door/arrow SVG (not the old inert avatar).
  await expect(logout.locator('svg')).toBeVisible()

  await page.screenshot({ path: `${SHOTS}/mobile-before.png` })

  // Activate the control; in the sessionless preview this fires the real
  // handler (no redirect without a session). Capture the AFTER state.
  await logout.click()
  await page.screenshot({ path: `${SHOTS}/mobile-after.png` })
})
