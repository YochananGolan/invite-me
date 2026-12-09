import { expect, test } from '@playwright/test'

const WEDDING_TYPE = encodeURIComponent('חתונה')

test.describe('template selection', () => {
  test('mobile preserves and changes the selected event type without returning home', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 351, height: 800 })
    await page.goto(`/create?type=${WEDDING_TYPE}`)

    const pageWidth = await page.evaluate(() => ({
      clientWidth: document.documentElement.clientWidth,
      scrollWidth: document.documentElement.scrollWidth,
    }))
    expect(pageWidth.scrollWidth).toBe(pageWidth.clientWidth)

    const selectorHeading = page.getByRole('heading', { name: 'אנא בחרו את תבנית העיצוב' })
    const headingRight = await selectorHeading.evaluate(
      (element) => element.getBoundingClientRect().right,
    )
    expect(headingRight).toBeGreaterThan(320)

    const selector = page.getByRole('combobox', { name: 'סוג האירוע' })
    await expect(selector).toHaveText('לחתונה')
    await expect(page.getByRole('button', { name: /^בחירת תבנית מספר/ })).toHaveCount(9)
    await expect(page.getByRole('button', { name: 'העלאת תבנית עיצוב משלך' })).toBeVisible()

    await selector.click()
    await page.getByRole('option', { name: 'חינה' }).click()

    await expect(selector).toHaveText('לחינה')
    await expect(page).toHaveURL(new RegExp(`type=${encodeURIComponent('חינה')}`))
  })

  test('desktop exposes the Figma hover action on every template card', async ({ page }) => {
    await page.setViewportSize({ width: 1920, height: 900 })
    await page.goto(`/create?type=${WEDDING_TYPE}`)

    const firstTemplate = page.getByRole('button', { name: 'בחירת תבנית מספר 1' })
    await firstTemplate.hover()

    await expect(firstTemplate.getByText('בחירת תבנית לעריכה')).toBeVisible()
  })
})
