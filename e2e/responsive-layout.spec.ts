import { expect, test } from '@playwright/test'

const VIEWPORT_HEIGHT = 900
const LANDING_WIDTHS = [
  { width: 320, columns: 2 },
  { width: 360, columns: 2 },
  { width: 390, columns: 2 },
  { width: 768, columns: 3 },
  { width: 1024, columns: 4 },
  { width: 1280, columns: 5 },
  { width: 1920, columns: 5 },
] as const

test('landing step numbers stay on the right and align with hero and home', async ({ page }) => {
  test.setTimeout(90_000)
  for (const width of [768, 900, 1024, 1199, 1200, 1280, 1440, 1920, 2560]) {
    await page.setViewportSize({ width, height: VIEWPORT_HEIGHT })
    await page.goto('/')
    await page.evaluate(() => document.fonts.ready)
    const heading = await page.locator('main h1').boundingBox()
    const home = await page.locator('header nav a[href="/"]').boundingBox()
    const steps = page.locator('main section ol')
    const firstBadge = await steps
      .locator('li')
      .first()
      .locator(':scope > span')
      .last()
      .boundingBox()
    expect(heading).not.toBeNull()
    expect(home).not.toBeNull()
    expect(firstBadge).not.toBeNull()
    if (!heading || !home || !firstBadge) throw new Error('Landing alignment anchors are missing')
    const badgeRight = firstBadge.x + firstBadge.width
    expect(Math.abs(badgeRight - heading.x - heading.width), `${width}px hero edge`).toBeLessThan(1)
    expect(Math.abs(badgeRight - home.x - home.width), `${width}px home edge`).toBeLessThan(1)
    const layout = await steps.evaluate((element) => ({
      width: element.getBoundingClientRect().width,
      scrollWidth: element.scrollWidth,
      numbersOnRight: Array.from(element.children).every((item) => {
        const label = item.firstElementChild?.getBoundingClientRect()
        const badge = item.lastElementChild?.getBoundingClientRect()
        return label && badge && badge.left >= label.right
      }),
    }))
    expect(layout.numbersOnRight, `${width}px number order`).toBe(true)
    expect(layout.scrollWidth, `${width}px stepper overflow`).toBeLessThanOrEqual(
      Math.ceil(layout.width),
    )
  }
})

test('landing info content ends at the proportional photo edge', async ({ page }) => {
  test.setTimeout(90_000)
  for (const width of [768, 800, 900, 960, 1024, 1280, 1440, 1785, 1920, 2560]) {
    await page.setViewportSize({ width, height: VIEWPORT_HEIGHT })
    await page.goto('/')
    await page.evaluate(() => document.fonts.ready)
    const section = page.locator('main > section').filter({
      has: page.getByRole('heading', { name: 'הכל בשליטה', exact: true }),
    })
    const blocks = await section.evaluate((element) =>
      Array.from(element.children).map((block) => {
        const photo = block.lastElementChild?.getBoundingClientRect()
        const list = block.querySelector('ul')
        const rows = Array.from(list?.children ?? []).map((row) => row.getBoundingClientRect())
        const lastRow = rows[2]
        if (!photo || !lastRow || rows.length !== 3)
          throw new Error('Information block anchors are missing')
        return {
          bottomDifference: Math.abs(lastRow.bottom - photo.bottom),
          photoRatio: photo.width / photo.height,
          rowsFit: rows.every((row, index) => {
            const previous = rows[index - 1]
            return !previous || row.top >= previous.bottom - 1
          }),
          textFits: Array.from(list?.querySelectorAll('p') ?? []).every(
            (paragraph) => paragraph.getBoundingClientRect().bottom <= photo.bottom + 1,
          ),
        }
      }),
    )
    expect(blocks).toHaveLength(2)
    for (const block of blocks) {
      expect(block.bottomDifference, `${width}px content bottom`).toBeLessThan(1)
      expect(block.photoRatio, `${width}px photo proportions`).toBeCloseTo(283 / 410, 2)
      expect(block.rowsFit, `${width}px row spacing`).toBe(true)
      expect(block.textFits, `${width}px text bounds`).toBe(true)
    }
  }
})

test('landing cards fit their container at phone, tablet and desktop widths', async ({ page }) => {
  test.setTimeout(90_000)

  for (const { width, columns } of LANDING_WIDTHS) {
    await page.setViewportSize({ width, height: VIEWPORT_HEIGHT })
    await page.goto('/', { waitUntil: 'domcontentloaded' })

    const grid = page.locator('main section[aria-label] > ul.grid')
    await expect(grid).toBeVisible()

    const layout = await grid.evaluate((element) => {
      const bounds = element.getBoundingClientRect()
      return {
        columns: getComputedStyle(element).gridTemplateColumns.split(' ').length,
        left: bounds.left,
        right: bounds.right,
        documentWidth: document.documentElement.scrollWidth,
      }
    })

    expect(layout.columns, `${width}px grid columns`).toBe(columns)
    expect(layout.left, `${width}px left gutter`).toBeGreaterThanOrEqual(14)
    expect(layout.right, `${width}px right gutter`).toBeLessThanOrEqual(width - 14)
    expect(layout.documentWidth, `${width}px document width`).toBeLessThanOrEqual(width)
  }
})

test('template cards reflow between the approved phone and desktop frames', async ({ page }) => {
  test.setTimeout(90_000)

  for (const { width, columns } of LANDING_WIDTHS) {
    await page.setViewportSize({ width, height: VIEWPORT_HEIGHT })
    await page.goto('/create', { waitUntil: 'domcontentloaded' })

    const grid = page.locator('main section > ul.grid')
    await expect(grid).toBeVisible()
    const layout = await grid.evaluate((element) => ({
      columns: getComputedStyle(element).gridTemplateColumns.split(' ').length,
      documentWidth: document.documentElement.scrollWidth,
    }))

    expect(layout.columns, `${width}px template columns`).toBe(columns)
    expect(layout.documentWidth, `${width}px document width`).toBeLessThanOrEqual(width)
  }
})

test('public pages reflow without horizontal document scrolling', async ({ page }) => {
  test.setTimeout(120_000)

  for (const route of ['/', '/management-tools', '/prices', '/guides', '/contact']) {
    for (const width of [320, 768, 1024, 1920]) {
      await page.setViewportSize({ width, height: VIEWPORT_HEIGHT })
      await page.goto(route, { waitUntil: 'domcontentloaded' })
      const documentWidth = await page.evaluate(() => document.documentElement.scrollWidth)
      expect(documentWidth, `${route} at ${width}px`).toBeLessThanOrEqual(width)
    }
  }
})

test('public footers leave no unused document height below them', async ({ page }) => {
  test.setTimeout(120_000)
  for (const route of ['/contact', '/guides', '/management-tools', '/prices']) {
    for (const height of [650, 2000]) {
      await page.setViewportSize({ width: 1340, height })
      await page.goto(route, { waitUntil: 'networkidle' })
      const footer = page.locator('footer')
      await expect(footer).toBeVisible()
      const geometry = await footer.evaluate((element) => ({
        unusedHeight:
          document.documentElement.scrollHeight -
          (element.getBoundingClientRect().bottom + window.scrollY),
        paddingBottom: getComputedStyle(element).paddingBottom,
      }))
      expect(Math.abs(geometry.unusedHeight), route + ' at height ' + height).toBeLessThanOrEqual(1)
      expect(geometry.paddingBottom).toBe('50px')
    }
    await page.setViewportSize({ width: 360, height: 770 })
    await expect(page.locator('footer')).toBeHidden()
  }
})
