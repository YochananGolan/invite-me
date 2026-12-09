import { expect, test } from '@playwright/test'

/**
 * AppShell responsive switch verification.
 *
 * `/style-guide` renders inside AppShell (src/app/(app)/layout.tsx) in the
 * PUBLIC variant, so it is the shell test target. This spec runs against a dev
 * server the operator starts on port 3102 via `playwright.shell.config.ts` — it
 * NEVER uses port 3000 (the owner's server).
 *
 * The shell now renders the SHARED, config-driven public nav: the desktop
 * top-nav (md+, carries the login pill) and the public mobile bottom bar (<md,
 * the five PUBLIC_NAV_ITEMS tabs). The assertions are role/visibility based
 * (deterministic, no screenshots):
 *   - desktop 1920: the desktop top-nav login pill is visible, the mobile
 *     bottom bar is hidden.
 *   - mobile 360: the mobile bottom bar is visible with its five public tabs,
 *     the desktop top-nav (hence the login pill) is hidden.
 */

// The public mobile bottom bar tab labels (PUBLIC_NAV_ITEMS display order). The
// guides tab uses the Figma 791-337 MOBILE label 'הדרכה' (the desktop top-nav
// 791-5077 uses the longer 'סרטוני הדרכה').
const TAB_LABELS = ['עמוד הבית', 'כלי ניהול', 'מחירים', 'הדרכה', 'צרו קשר']
// The login pill text lives only in the desktop top-nav (hidden md:block).
const LOGIN_LABEL = 'התחברות'
// The fixed mobile bottom bar is its own <nav> landmark, named distinctly from
// the desktop links landmark ('ניווט ראשי') so this locator never collides with
// the desktop top-nav's icon-only Home link (which shares the home tab's
// accessible name 'עמוד הבית').
const MOBILE_NAV_LABEL = 'ניווט תחתון'

const DESKTOP = { width: 1920, height: 1080 }
const MOBILE = { width: 360, height: 770 }

test('desktop (1920) shows the top-nav login pill and hides the mobile bar', async ({ page }) => {
  await page.setViewportSize(DESKTOP)
  await page.goto('/style-guide')

  // The desktop top-nav (md+) carries the login pill.
  await expect(page.getByRole('button', { name: LOGIN_LABEL })).toBeVisible()

  // The mobile bottom bar carries `md:hidden`, so the whole bar landmark is not
  // visible at >=768px. Scope to the mobile <nav> so this does not match the
  // desktop top-nav's Home icon link (same accessible name as the home tab).
  const mobileBar = page.getByRole('navigation', { name: MOBILE_NAV_LABEL })
  await expect(mobileBar).toBeHidden()
})

test('mobile (360) shows the public bottom bar and hides the desktop top-nav', async ({ page }) => {
  await page.setViewportSize(MOBILE)
  await page.goto('/style-guide')

  // The public mobile bottom bar is visible with all five tabs (as links).
  // Scope to the mobile <nav> so TAB_LABELS[0] ('עמוד הבית') matches the mobile
  // home tab, not the desktop top-nav's Home icon link of the same name.
  const mobileBar = page.getByRole('navigation', { name: MOBILE_NAV_LABEL })
  await expect(mobileBar).toBeVisible()
  for (const label of TAB_LABELS) {
    await expect(mobileBar.getByRole('link', { name: label })).toBeVisible()
  }

  // The desktop top-nav is `hidden md:block`, so its login pill is hidden <768px.
  await expect(page.getByRole('button', { name: LOGIN_LABEL })).toBeHidden()
})
