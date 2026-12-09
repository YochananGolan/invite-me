import { expect, test } from '@playwright/test'

const payload = {
  guest: {
    id: 'guest-test',
    event_id: 'event-test',
    first_name: 'Test',
    last_name: 'Guest',
    phone: null,
    status: 'pending',
    adults: 1,
    children: 0,
    table_number: '22',
    allergy_note: '',
  },
  eventDetails: {
    title: 'Test event',
    date: '2099-01-15',
    time: '19:30',
    hallName: 'Test Hall',
    hallAddress: 'Test Address',
  },
  invitationUrl: '',
}

for (const viewport of [
  { width: 360, height: 743 },
  { width: 1440, height: 1000 },
]) {
  test(`public RSVP ${viewport.width}px: confirmation, failure and retry`, async ({ page }) => {
    await page.setViewportSize(viewport)
    const errors: string[] = []
    const writes: Record<string, unknown>[] = []
    page.on('pageerror', (error) => errors.push(error.message))
    let fail = true
    // No live backend, database, messaging or payment calls are permitted in this check.
    await page.route('**/*', async (route) => {
      const request = route.request(),
        url = new URL(request.url())
      if (url.origin !== 'http://localhost:3000') return route.abort()
      if (url.pathname === '/api/guest-rsvp') {
        if (request.method() === 'POST') {
          writes.push(request.postDataJSON())
          if (fail) {
            fail = false
            return route.fulfill({
              status: 503,
              contentType: 'application/json',
              body: JSON.stringify({ error: 'Test failure' }),
            })
          }
          return route.fulfill({
            status: 200,
            contentType: 'application/json',
            body: JSON.stringify({ success: true, data: { id: 'guest-test', status: 'approved' } }),
          })
        }
        return route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify(payload),
        })
      }
      if (url.pathname.startsWith('/api/')) return route.abort()
      return route.continue()
    })
    await page.goto('/event-test/guest-test')
    await expect(page.getByRole('button', { name: 'מגיעים', exact: true })).toBeVisible()
    await page.screenshot({
      path: `test-results/rsvp/invitation-${viewport.width}.png`,
      fullPage: true,
    })
    await page.getByRole('button', { name: 'מגיעים', exact: true }).click()
    await expect(page.getByRole('spinbutton', { name: 'סה״כ בוגרים', exact: true })).toHaveValue(
      '1',
    )
    await page.getByRole('button', { name: 'הוספה: סה״כ בוגרים', exact: true }).click()
    await page.screenshot({ path: `test-results/rsvp/form-${viewport.width}.png`, fullPage: true })
    const submitButton = page.getByRole('button', { name: 'שליחה', exact: true })
    await submitButton.click()
    await expect(page.getByRole('main').getByRole('alert')).toBeVisible()
    await expect(page.getByRole('spinbutton', { name: 'סה״כ בוגרים', exact: true })).toHaveValue(
      '2',
    )
    await submitButton.click()
    await expect(page.getByText('אישור ההגעה נשלח בהצלחה')).toBeVisible()
    await expect(page.getByText('מספר השולחן שלכם:')).toContainText('22')
    const mapsLink = page.getByText('Google Maps', { exact: true })
    await expect(mapsLink).toHaveAttribute('href', /Test%20Address/)
    await expect(mapsLink).toBeHidden()
    expect(writes).toHaveLength(2)
    expect(writes[1]).toMatchObject({
      eventId: 'event-test',
      guestId: 'guest-test',
      status: 'approved',
      adults: 2,
    })
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
    await page.screenshot({
      path: `test-results/rsvp/success-${viewport.width}.png`,
      fullPage: true,
    })
    expect(errors).toEqual([])
  })
}
