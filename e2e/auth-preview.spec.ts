import { expect, test } from '@playwright/test'

/**
 * Visual capture of the 8 auth screens for section-by-section comparison to the
 * Figma frames (file cVa2UIEga92Q2Y3lV2oX8f). This spec is driven against a
 * dev server on port 3101 via `playwright.auth-preview.config.ts` — it NEVER
 * uses port 3000 (the owner's server). It is a screenshot/QA aid, not a CI gate.
 *
 * Each case navigates the preview route with tab/step query params and the
 * matching viewport (desktop 1920×970, mobile 360×770), then saves a PNG under
 * e2e/__screenshots__/ for manual fidelity review.
 */
interface Screen {
  name: string
  query: string
  width: number
  height: number
}

const DESKTOP = { width: 1920, height: 970 }
const MOBILE = { width: 360, height: 770 }

const screens: Screen[] = [
  { name: 'desktop-register', query: 'tab=register&step=entry', ...DESKTOP },
  { name: 'desktop-sign-in', query: 'tab=signIn&step=entry', ...DESKTOP },
  { name: 'desktop-otp', query: 'tab=register&step=otp', ...DESKTOP },
  { name: 'desktop-full-name', query: 'tab=register&step=fullName', ...DESKTOP },
  { name: 'mobile-register', query: 'tab=register&step=entry', ...MOBILE },
  { name: 'mobile-sign-in', query: 'tab=signIn&step=entry', ...MOBILE },
  { name: 'mobile-otp', query: 'tab=register&step=otp', ...MOBILE },
  { name: 'mobile-full-name', query: 'tab=register&step=fullName', ...MOBILE },
]

for (const screen of screens) {
  test(`auth screen: ${screen.name}`, async ({ page }) => {
    await page.setViewportSize({ width: screen.width, height: screen.height })
    await page.goto(`/auth-preview?${screen.query}`)

    // The RTL Hebrew document shell is in place.
    const html = page.locator('html')
    await expect(html).toHaveAttribute('lang', 'he')
    await expect(html).toHaveAttribute('dir', 'rtl')

    // The modal dialog is mounted and visible.
    await expect(page.getByRole('dialog')).toBeVisible()

    // Let the open/slide-in animation (desktop fade / mobile sheet slide-up)
    // settle so the screenshot captures the final resting position.
    await page.waitForTimeout(400)

    await page.screenshot({
      path: `e2e/__screenshots__/${screen.name}.png`,
      fullPage: false,
    })
  })
}
