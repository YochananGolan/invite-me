import { expect, test, type Locator, type Page } from '@playwright/test'

/**
 * Unified-nav PIXEL-PERFECT visual verification.
 *
 * Runs against a dev server the OPERATOR starts on port 3105
 * (`npm run dev -- -p 3105`) via `playwright.nav.config.ts` (never port 3000).
 *
 * Each test does TWO things so the spec is both a regression guard and a visual
 * QA aid:
 *   1. ASSERTS the structural pieces of the nav (logo, login pill, config link
 *      set, active-link #C70700 / aria-current, mobile bar landmark + the
 *      correct variant tab set) — these fail loudly if FEAT-001/FEAT-002 nav
 *      regresses.
 *   2. SCREENSHOTS the relevant section (`toHaveScreenshot`) so a human can
 *      compare it against the Figma frame region by region:
 *        - desktop top-nav  -> Figma 791-5077
 *        - mobile public bar -> Figma 791-337
 *        - mobile app bar    -> Figma 791-461
 *
 * SCOPE NOTE:
 *   The desktop header band now renders the REAL Figma decorative "lights"
 *   background (`public/nav/header-lights.png`) at 57% opacity over #EEECEC, and
 *   the nav icons are the REAL exported Figma vector shapes (nodes 791-*). The
 *   baselines below were regenerated against that real-asset render.
 *   The authenticated APP-variant mobile bar (791-461) still requires a logged-in
 *   SSR render; whether that can be reproduced live is handled by the app-variant
 *   test below and documented, not faked.
 */

// Public mobile bottom-nav tab labels (PUBLIC_NAV_ITEMS order). The guides tab
// uses the Figma 791-337 MOBILE label 'הדרכה' (the desktop top-nav 791-5077
// uses the longer 'סרטוני הדרכה' — asserted separately in the desktop tests).
const PUBLIC_TAB_LABELS = ['עמוד הבית', 'כלי ניהול', 'מחירים', 'הדרכה', 'צרו קשר'] as const
// App mobile bottom-nav labels (APP_NAV_ITEMS order, Figma 791-461).
const APP_TAB_LABELS = ['לוח בקרה', 'אורחים', 'פרטי אירוע', 'עיצוב הזמנה', 'עוד'] as const
const LOGIN_LABEL = 'התחברות'
const LOGO_ALT = /Meet/i

const DESKTOP = { width: 1920, height: 1080 }
const MOBILE = { width: 360, height: 770 }

// Snapshot options tuned for cross-machine runs: a small pixel-diff tolerance
// absorbs antialiasing/font-hinting noise so the baseline is reusable, while
// still catching structural layout drift.
const SNAPSHOT = { maxDiffPixelRatio: 0.02 } as const

/** The desktop top-nav header landmark (DesktopTopNav renders a <header>). */
function desktopHeader(page: Page) {
  return page.locator('header').first()
}

/** The mobile bottom bar landmark (MobileBottomNav: fixed bottom <nav>). */
function mobileBar(page: Page) {
  return page.locator('nav.fixed.bottom-0')
}

async function requireBoundingBox(locator: Locator) {
  const box = await locator.boundingBox()
  expect(box).not.toBeNull()
  if (box === null) {
    throw new Error(`Expected a rendered bounding box for ${locator.toString()}`)
  }
  return box
}

/**
 * The desktop top-nav links group (DesktopTopNav's inner <nav>, aria-label
 * "ניווט ראשי"). Scoped via `header nav` so a label query hits the nav link and
 * NOT a same-text link elsewhere on the landing page (the landing body/footer
 * reuse words like "מחירים"). The mobile bar is a separate <nav> landmark named
 * "ניווט תחתון" (distinct from the desktop links) and lives outside <header>, so
 * this selector never collides with it.
 */
function desktopNavLinks(page: Page) {
  return page.locator('header nav')
}

test.describe('desktop top-nav (Figma 791-5077)', () => {
  test('landing / renders the full top-nav and matches the Figma band', async ({ page }) => {
    await page.setViewportSize(DESKTOP)
    await page.goto('/')

    // Structure: real logo, login pill, and the four text config links
    // (home is the icon link, filtered out of the text group). Config links are
    // scoped to the desktop top-nav's own <nav> so landing-body links with the
    // same text (e.g. "מחירים") don't cause a strict-mode double match.
    await expect(page.getByRole('img', { name: LOGO_ALT }).first()).toBeVisible()
    await expect(page.getByRole('button', { name: LOGIN_LABEL })).toBeVisible()
    const navLinks = desktopNavLinks(page)
    for (const label of ['כלי ניהול', 'מחירים', 'סרטוני הדרכה', 'צרו קשר']) {
      await expect(navLinks.getByRole('link', { name: label })).toBeVisible()
    }

    // Section screenshot of the header band for Figma 791-5077 comparison.
    await expect(desktopHeader(page)).toHaveScreenshot('desktop-top-nav-landing.png', SNAPSHOT)
  })

  test('active public link gets #C70700 + aria-current on /prices', async ({ page }) => {
    await page.setViewportSize(DESKTOP)
    await page.goto('/prices')

    // Scope to the desktop top-nav's own <nav> so the assertion targets the
    // nav link, not any same-text link in the page body.
    const activeLink = desktopNavLinks(page).getByRole('link', { name: 'מחירים' })
    await expect(activeLink).toHaveAttribute('aria-current', 'page')
    // text-danger == #C70700 (globals.css token).
    await expect(activeLink).toHaveClass(/text-danger/)
  })

  test('style-guide renders the same public desktop top-nav', async ({ page }) => {
    await page.setViewportSize(DESKTOP)
    await page.goto('/style-guide')

    await expect(page.getByRole('button', { name: LOGIN_LABEL })).toBeVisible()
    await expect(desktopHeader(page)).toHaveScreenshot('desktop-top-nav-style-guide.png', SNAPSHOT)
  })
})

test.describe('authenticated desktop top bar (Figma 894-18690)', () => {
  test('RTL matches the Figma placement and visual baseline', async ({ page }) => {
    await page.setViewportSize(DESKTOP)
    await page.goto('/app-shell-preview?dir=rtl')

    const preview = page.locator('main')
    await expect(preview).toHaveAttribute('dir', 'rtl')

    const header = page.locator('header')
    const heading = page.getByRole('heading', { name: 'דוחות אורחים מוזמנים' })
    const actions = page.getByRole('group', { name: 'פעולות אזור אישי' })
    const logout = page.getByRole('button', { name: 'התנתקות' })
    const invite = page.getByRole('button', { name: 'הזמנת אורחים' })
    const counter = page.getByText('הזמנות שנותרו לשליחה: 0', { exact: true })

    const [headingBox, actionsBox, logoutBox, inviteBox, counterBox] = await Promise.all([
      requireBoundingBox(heading),
      requireBoundingBox(actions),
      requireBoundingBox(logout),
      requireBoundingBox(invite),
      requireBoundingBox(counter),
    ])

    expect(actionsBox.x).toBeLessThan(headingBox.x)
    expect(logoutBox.x).toBeLessThan(inviteBox.x)
    expect(inviteBox.x).toBeLessThan(counterBox.x)

    await expect(header).toHaveScreenshot('authenticated-top-bar-rtl.png', SNAPSHOT)
  })

  test('LTR mirrors the same semantic structure without local direction overrides', async ({
    page,
  }) => {
    await page.setViewportSize(DESKTOP)
    await page.goto('/app-shell-preview?dir=ltr')

    const preview = page.locator('main')
    await expect(preview).toHaveAttribute('dir', 'ltr')

    const header = page.locator('header')
    await expect(header).not.toHaveAttribute('dir')

    const heading = page.getByRole('heading', { name: 'דוחות אורחים מוזמנים' })
    const actions = page.getByRole('group', { name: 'פעולות אזור אישי' })
    const logout = page.getByRole('button', { name: 'התנתקות' })
    const invite = page.getByRole('button', { name: 'הזמנת אורחים' })
    const counter = page.getByText('הזמנות שנותרו לשליחה: 0', { exact: true })

    const [headingBox, actionsBox, logoutBox, inviteBox, counterBox] = await Promise.all([
      requireBoundingBox(heading),
      requireBoundingBox(actions),
      requireBoundingBox(logout),
      requireBoundingBox(invite),
      requireBoundingBox(counter),
    ])

    expect(headingBox.x).toBeLessThan(actionsBox.x)
    expect(counterBox.x).toBeLessThan(inviteBox.x)
    expect(inviteBox.x).toBeLessThan(logoutBox.x)
  })
})

test.describe('mobile public bottom-nav (Figma 791-337)', () => {
  test('landing / at 360 renders the five public tabs and matches Figma', async ({ page }) => {
    await page.setViewportSize(MOBILE)
    await page.goto('/')

    // The desktop top-nav is hidden md:block, so the login pill is gone <768px.
    await expect(page.getByRole('button', { name: LOGIN_LABEL })).toBeHidden()

    const bar = mobileBar(page)
    await expect(bar).toBeVisible()
    // Scope tab lookups to the bar so a same-text link in the landing body
    // (e.g. "מחירים") does not produce a strict-mode double match.
    for (const label of PUBLIC_TAB_LABELS) {
      await expect(bar.getByRole('link', { name: label })).toBeVisible()
    }

    await expect(bar).toHaveScreenshot('mobile-public-bottom-nav.png', SNAPSHOT)
  })
})

test.describe('mobile app bottom-nav (Figma 791-461)', () => {
  /**
   * The APP-variant mobile bar only renders inside the (protected) AppShell,
   * which is behind the server-side guard: an unauthenticated request to a
   * protected route is redirected to '/' before the shell renders. There is no
   * reproducible logged-in SSR session in this environment (session is
   * browser/localStorage-backed until SSR cookie persistence lands — out of
   * scope here), so a LIVE screenshot of 791-461 cannot be captured without an
   * authenticated session.
   *
   * This test asserts that honest reality (the guard redirect) so the gap is
   * encoded in the suite rather than silently skipped, and documents in
   * verification.md that the app-variant mobile screenshot is pending an
   * authenticated session. The jsdom MobileBottomNav tests (FEAT-001) already
   * assert the APP tab set + active state structurally.
   */
  test('protected route redirects unauth to / (app bar not reachable live)', async ({ page }) => {
    await page.setViewportSize(MOBILE)
    await page.goto('/dashboard')

    // Guard redirect to landing: the PUBLIC mobile bar renders, so the app tab
    // set must NOT be present IN THE BAR. (Some app words like "אורחים" also
    // appear in the landing body, so the absence check is scoped to the bar —
    // this proves the app-variant bar did not render, not that the word is
    // absent from the whole page.)
    await expect(page).toHaveURL(/\/$/)
    const bar = mobileBar(page)
    for (const label of APP_TAB_LABELS) {
      await expect(bar.getByRole('link', { name: label })).toHaveCount(0)
    }
  })
})
