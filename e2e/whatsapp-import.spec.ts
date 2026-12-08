import { expect, test } from '@playwright/test'
import { he } from '../src/i18n/he'

for (const width of [360, 1440]) {
  test(`WhatsApp import ${width}px: retry, link, connection, disconnect and keyboard`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 })
    const calls: string[] = [],
      errors: string[] = []
    page.on('pageerror', (error) => errors.push(error.message))
    let fail = true
    let isConnected = false
    await page.route('**/*', async (route) => {
      const request = route.request(),
        url = new URL(request.url())
      if (url.origin !== 'http://localhost:3117') return route.abort()
      if (url.pathname === '/api/greenapi/guest-import') {
        const { action } = request.postDataJSON()
        calls.push(action)
        if (fail && action === 'connect') {
          fail = false
          return route.fulfill({ status: 503, json: { code: 'IMPORT_UNAVAILABLE' } })
        }
        if (action === 'connect') isConnected = true
        return route.fulfill({
          json:
            action === 'connect'
              ? {
                  activeSessions: 0,
                  expiresInSeconds: 600,
                  connectUrl: 'https://wa.me/972500000000?text=CONNECT%20' + 'a'.repeat(48),
                }
              : { activeSessions: action === 'status' && isConnected ? 1 : 0 },
        })
      }
      if (url.pathname.startsWith('/api/')) return route.abort()
      return route.continue()
    })
    await page.goto('/app-shell-preview?whatsappImport=true')
    await page.getByRole('button', { name: he.guestCreation.whatsappTitle }).click()
    const dialog = page.getByRole('dialog')
    await expect(dialog.getByText(he.whatsappImport.sessions.replace('{count}', '0'))).toBeVisible()
    await dialog.getByRole('button', { name: he.whatsappImport.connect }).click()
    await expect(dialog.getByText(he.whatsappImport.error)).toBeVisible()
    await dialog.getByRole('button', { name: he.whatsappImport.connect }).click()
    await expect(dialog.getByRole('link', { name: he.whatsappImport.open })).toHaveAttribute(
      'href',
      /^https:\/\/wa.me\//,
    )
    // Inspect the link; do not open WhatsApp or send any message.
    await expect(dialog.getByRole('button', { name: he.whatsappImport.check })).toHaveCount(0)
    await page.evaluate(() => window.dispatchEvent(new Event('focus')))
    await expect(dialog.getByText(he.whatsappImport.sessions.replace('{count}', '1'))).toBeVisible()
    await page.screenshot({ path: `test-results/whatsapp-import/connected-${width}.png` })
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    ).toBe(true)
    await dialog.getByRole('button', { name: he.whatsappImport.disconnect }).click()
    await expect(dialog.getByText(he.whatsappImport.disconnected)).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(dialog).toBeHidden()
    expect(calls.filter((action) => action !== 'status')).toEqual([
      'connect',
      'connect',
      'disconnect',
    ])
    expect(calls.filter((action) => action === 'status').length).toBeGreaterThanOrEqual(2)
    expect(errors).toEqual([])
  })
}
