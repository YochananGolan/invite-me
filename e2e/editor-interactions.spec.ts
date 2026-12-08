import { expect, test } from '@playwright/test'
import { createEventDraft } from '../src/domain/event-draft'
import { invitationStickers } from '../src/domain/invitation-stickers'
import { he } from '../src/i18n/he'
import finalCatalog from '../src/domain/final-invitation-template-catalog.json'
import { isEventType } from '../src/domain/event-types'
import { getInvitationTemplate } from '../src/domain/invitation-templates'

test('editor Back keeps the wedding event type in template selection', async ({ page }) => {
  const eventType = 'חתונה'
  await page.goto(`/create?type=${encodeURIComponent(eventType)}`)
  const draft = createEventDraft(eventType, 'figma-final-1618-5452-v1')
  await page.evaluate(
    (value) => sessionStorage.setItem('meet-m:event-draft', JSON.stringify(value)),
    draft,
  )
  await page.goto('/invitation-design')
  await expect(
    page.getByRole('button', { name: he.invitationEditor.actions.save, exact: true }),
  ).toBeEnabled()
  await page.getByRole('button', { name: he.invitationEditor.tools.text, exact: true }).click()
  await page.getByRole('button', { name: he.invitationEditor.actions.back, exact: true }).click()
  await page
    .getByRole('button', { name: he.invitationEditor.exitDialog.confirm, exact: true })
    .click()

  await expect(page).toHaveURL(`/create?type=${encodeURIComponent(eventType)}`)
  await expect(
    page.getByRole('combobox', { name: he.templateSelection.selectorAriaLabel }),
  ).toHaveText(`ל${eventType}`)
  await expect(
    page.getByRole('img', { name: he.templateSelection.templatePreviewAlt }),
  ).toHaveAttribute('src', '/templates/final-2026-11/1618-5452/preview.png')
})

for (const template of finalCatalog) {
  test(`final catalog renders, saves and restores ${template.eventType}`, async ({
    page,
  }, testInfo) => {
    test.setTimeout(90_000)
    if (!isEventType(template.eventType)) throw new Error('Unknown event type')
    const draft = createEventDraft(template.eventType, template.id)
    Object.assign(draft.details, {
      brideName: 'Test Bride',
      groomName: 'Test Groom',
      boyName: 'Test Boy',
      girlName: 'Test Girl',
      boyParents: 'Test Parents',
      girlParents: 'Test Parents',
      babyParents: 'Test Parents',
      birthdayName: 'Test Birthday',
      businessName: 'Test Company',
      businessContact: 'Test Contact',
      hostName: 'Test Host',
      date: '2030-11-12',
      time: '19:30',
      hallName: 'Test Hall',
      hallAddress: 'Test Address 123',
    })
    await page.setViewportSize({ width: 1440, height: 1000 })
    await page.addInitScript(
      (value) => sessionStorage.setItem('meet-m:event-draft', JSON.stringify(value)),
      draft,
    )
    await page.goto('/invitation-design')
    const save = page.getByRole('button', { name: he.invitationEditor.actions.save, exact: true })
    await expect(save).toBeEnabled()
    await expect(page.getByText(he.invitationEditor.actions.loadFailed)).toHaveCount(0)
    await page.locator('.lower-canvas').screenshot({ path: testInfo.outputPath('invitation.png') })

    if (template.photos?.length) {
      const box = await page.locator('.upper-canvas').boundingBox()
      if (!box) throw new Error('Canvas is missing')
      const photo = template.photos[0]
      if (!photo) throw new Error('Photo frame is missing')
      await page.mouse.click(
        box.x + ((photo.x + photo.width / 2) / template.width) * box.width,
        box.y + ((photo.y + photo.height / 2) / template.height) * box.height,
      )
      const dialog = page.getByRole('dialog', { name: he.invitationPhoto.title })
      await expect(dialog).toBeVisible()
      const image = await page.evaluate(() => {
        const canvas = document.createElement('canvas')
        canvas.width = 320
        canvas.height = 320
        const context = canvas.getContext('2d')
        if (!context) throw new Error('No fixture image context')
        context.fillStyle = '#2299cc'
        context.fillRect(0, 0, 320, 320)
        context.fillStyle = '#ffbb33'
        context.fillRect(80, 80, 160, 160)
        return canvas.toDataURL('image/png').split(',')[1]
      })
      if (!image) throw new Error('Fixture image is empty')
      await dialog.locator('input[type=file]').setInputFiles({
        name: 'synthetic.png',
        mimeType: 'image/png',
        buffer: Buffer.from(image, 'base64'),
      })
      await dialog.getByRole('button', { name: he.invitationPhoto.save, exact: true }).click()
      await expect(dialog).toHaveCount(0)
      await expect
        .poll(() =>
          page.locator('.lower-canvas').evaluate((element, frame) => {
            const canvas = element as HTMLCanvasElement
            const context = canvas.getContext('2d')
            if (!context) return false
            const x = Math.floor(((frame.x + frame.width / 2) / 600) * canvas.width)
            const y = Math.floor(((frame.y + frame.height / 2) / 1060) * canvas.height)
            const [red = 0, , blue = 0] = context.getImageData(x, y, 1, 1).data
            return red - blue > 30
          }, photo),
        )
        .toBe(true)
    }

    await save.click()
    await expect
      .poll(
        () => page.evaluate(() => sessionStorage.getItem('meet-m:invitation-document') !== null),
        { timeout: 15_000 },
      )
      .toBe(true)
    const stored = await page.evaluate(() =>
      JSON.parse(sessionStorage.getItem('meet-m:invitation-document') ?? 'null'),
    )
    expect(stored.templateId).toBe(template.id)
    expect(stored.page.width).toBe(600)
    expect(stored.page.height).toBe(1060)
    expect(stored.page.background.value).toBe(getInvitationTemplate(template.id).background)
    const text = stored.objects.map((object: { text?: string }) => object.text ?? '').join('\n')
    if (template.texts.some((layer) => layer.content.includes('{hallName}')))
      expect(text).toContain('Test Hall')
    expect(text).toContain('Test Address 123')
    expect(text).not.toMatch(/\{[a-zA-Z]+\}|פוראבר|מיכל|דני כהן|holiday@/)
    for (const photo of template.photos ?? []) {
      expect(
        stored.objects.find((object: { photoSlotId?: string }) => object.photoSlotId === photo.id)
          ?.assetId,
      ).toBeTruthy()
    }
    await page.reload()
    await expect(save).toBeEnabled()
    await expect(page.getByText(he.invitationEditor.actions.loadFailed)).toHaveCount(0)
    await page.setViewportSize({ width: 360, height: 800 })
    await page
      .locator('.lower-canvas')
      .screenshot({ path: testInfo.outputPath('invitation-mobile.png') })
    const size = await page.locator('.upper-canvas').boundingBox()
    expect(size?.width).toBeLessThanOrEqual(360)
  })
}

test('photo zone highlights without changing artwork and separates clicks from drags', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 1000 })
  await page.addInitScript(
    (draft) => {
      sessionStorage.setItem('meet-m:event-draft', JSON.stringify(draft))
    },
    createEventDraft('חתונה', 'figma-1510-30-v1'),
  )
  await page.goto('/invitation-design')
  await expect(page.getByRole('button', { name: he.invitationEditor.actions.save })).toBeEnabled()
  const canvas = page.locator('.upper-canvas')
  const artwork = page.locator('.lower-canvas')
  const imageBeforeHover = await artwork.evaluate((element) =>
    (element as HTMLCanvasElement).toDataURL(),
  )
  const box = await canvas.boundingBox()
  if (!box) throw new Error('Invitation canvas is missing')
  const x = box.x + box.width * 0.5
  const y = box.y + box.height * 0.25
  const outsideX = box.x + box.width * 0.2
  await page.mouse.move(outsideX, y)
  await expect(page.getByText(he.invitationEditor.actions.replacePhotoHint)).toHaveCount(0)
  await page.mouse.click(outsideX, y)
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await page.mouse.move(x, y)
  await expect(page.getByText(he.invitationEditor.actions.replacePhotoHint)).toBeVisible()
  await page.mouse.move(outsideX, y)
  await expect(page.getByText(he.invitationEditor.actions.replacePhotoHint)).toHaveCount(0)
  await page.mouse.move(x, y)
  await expect(page.getByText(he.invitationEditor.actions.replacePhotoHint)).toBeVisible()
  expect(await artwork.evaluate((element) => (element as HTMLCanvasElement).toDataURL())).toBe(
    imageBeforeHover,
  )

  await page.mouse.down()
  await page.mouse.move(x + 60, y + 30, { steps: 8 })
  // Returning to the start must still count as a drag.
  await page.mouse.move(x, y, { steps: 8 })
  await page.mouse.up()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await page.mouse.click(x, y)
  await expect(page.getByRole('dialog', { name: he.invitationPhoto.title })).toBeVisible()
  await page.getByRole('button', { name: he.invitationPhoto.cancel, exact: true }).click()

  await page.getByRole('slider', { name: he.invitationEditor.actions.zoomPercent }).fill('150')
  const imageBeforePan = await artwork.evaluate((element) =>
    (element as HTMLCanvasElement).toDataURL(),
  )
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x + 60, y + 30, { steps: 8 })
  await page.mouse.up()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect
    .poll(() => artwork.evaluate((element) => (element as HTMLCanvasElement).toDataURL()))
    .not.toBe(imageBeforePan)
  await page.mouse.move(0, 0)
  await expect(page.getByText(he.invitationEditor.actions.replacePhotoHint)).toHaveCount(0)
})

test('photo zone ignores touch drags and accepts taps on mobile', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 })
  await page.addInitScript(
    (draft) => {
      sessionStorage.setItem('meet-m:event-draft', JSON.stringify(draft))
    },
    createEventDraft('חתונה', 'figma-1510-30-v1'),
  )
  await page.goto('/invitation-design')
  await expect(page.getByRole('button', { name: he.invitationEditor.actions.save })).toBeEnabled()
  const box = await page.locator('.upper-canvas').boundingBox()
  if (!box) throw new Error('Invitation canvas is missing')
  const point = { x: box.x + box.width * 0.5, y: box.y + box.height * 0.25 }
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [point] })
  await cdp.send('Input.dispatchTouchEvent', {
    type: 'touchMove',
    touchPoints: [{ x: point.x + 50, y: point.y + 30 }],
  })
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await page.touchscreen.tap(point.x, point.y)
  await expect(page.getByRole('dialog', { name: he.invitationPhoto.title })).toBeVisible()
  await cdp.detach()
})

test('sticker tool is available on desktop and mobile', async ({ page }) => {
  const sticker = invitationStickers[0]
  if (!sticker) throw new Error('Sticker catalog is empty')
  for (const width of [1440, 360]) {
    await page.setViewportSize({ width, height: 1000 })
    await page.goto('/invitation-design')
    const tool = page.getByRole('button', { name: he.invitationEditor.tools.sticker, exact: true })
    await expect(tool).toBeEnabled()
    await tool.click()
    await expect(tool).toHaveAttribute('aria-pressed', 'true')
    await expect(
      page.getByRole('heading', { name: he.invitationEditor.tools.sticker }),
    ).toBeVisible()
    const artwork = page.locator('.lower-canvas')
    const before = await artwork.evaluate((element) => (element as HTMLCanvasElement).toDataURL())
    await page
      .getByRole('button', {
        name: `${he.invitationEditor.panels.stickers.add} ${sticker.label}`,
        exact: true,
      })
      .click()
    await expect
      .poll(() => artwork.evaluate((element) => (element as HTMLCanvasElement).toDataURL()))
      .not.toBe(before)
  }
})

test('modal details appear on the canvas and survive a template switch', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 })
  await page.goto(`/create?type=${encodeURIComponent('חתונה')}`)
  await page.getByRole('button', { name: 'בחירת תבנית מספר 1' }).click()
  await page.getByRole('textbox', { name: 'שם הכלה' }).fill('דנה')
  await page.getByRole('textbox', { name: 'שם החתן' }).fill('יואב')
  await page.getByRole('textbox', { name: 'שם הורי הכלה' }).fill('רות ועמי')
  await page.getByRole('textbox', { name: 'שם הורי החתן' }).fill('שרה ודוד')
  await page.getByRole('textbox', { name: 'שם האולם' }).fill('אולם הדר')
  await page.getByRole('textbox', { name: 'כתובת האולם' }).fill('רחוב הגפן 5')
  await page.getByRole('textbox', { name: 'כמות השולחנות' }).fill('18')
  await page.getByRole('button', { name: 'שליחה' }).click()
  await expect(page).toHaveURL(/\/invitation-design$/)
  await page.addStyleTag({ content: 'nextjs-portal { pointer-events: none !important; }' })
  await expect(page.getByRole('button', { name: 'שמירה' })).toBeEnabled()
  await page.getByRole('button', { name: 'שמירה' }).click()
  const firstDocument = await page.evaluate(() =>
    JSON.parse(sessionStorage.getItem('meet-m:invitation-document') || '{}'),
  )
  const text = firstDocument.objects.map((object: { text: string }) => object.text).join(' | ')
  for (const value of ['דנה', 'יואב', 'רות ועמי', 'שרה ודוד', 'אולם הדר', 'רחוב הגפן 5', '18']) {
    expect(text).toContain(value)
  }

  await page.getByRole('button', { name: 'תבנית', exact: true }).click()
  await page.getByRole('button', { name: 'תבנית 2' }).click()
  await expect(page.getByRole('button', { name: 'תבנית 2' })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  await page.getByRole('button', { name: 'שמירה' }).click()
  const secondDocument = await page.evaluate(() =>
    JSON.parse(sessionStorage.getItem('meet-m:invitation-document') || '{}'),
  )
  expect(secondDocument.templateId).toBe('template-2')
  expect(secondDocument.page.background.value).toBe('/editor/invitation-modern-background.svg')
  expect(secondDocument.objects.map((object: { text: string }) => object.text)).toEqual(
    firstDocument.objects.map((object: { text: string }) => object.text),
  )
  expect(
    await page.evaluate(
      () => JSON.parse(sessionStorage.getItem('meet-m:event-draft') || '{}').templateId,
    ),
  ).toBe('template-2')
  await page.reload()
  await page.addStyleTag({ content: 'nextjs-portal { pointer-events: none !important; }' })
  await expect(page.getByRole('button', { name: 'שמירה' })).toBeEnabled()
  await page.getByRole('button', { name: 'תבנית', exact: true }).click()
  await expect(page.getByRole('button', { name: 'תבנית 2' })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  await page.getByRole('button', { name: 'תבנית 1' }).click()
  await expect(page.getByRole('button', { name: 'תבנית 1' })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  await page.getByRole('button', { name: 'שמירה' }).click()
  const restoredDocument = await page.evaluate(() =>
    JSON.parse(sessionStorage.getItem('meet-m:invitation-document') || '{}'),
  )
  expect(restoredDocument.templateId).toBe('template-1')
  expect(restoredDocument.page.background.value).toBe('/editor/invitation-background.png')
  expect(restoredDocument.objects.map((object: { text: string }) => object.text)).toEqual(
    firstDocument.objects.map((object: { text: string }) => object.text),
  )
})

test('zoom and selected text settings affect the invitation document', async ({ page }) => {
  await page.goto('/invitation-design')
  await expect(page.getByRole('button', { name: 'שמירה' })).toBeEnabled()

  const canvas = page.locator('.upper-canvas')
  const box = await canvas.boundingBox()
  expect(box).not.toBeNull()
  await page.mouse.dblclick(box!.x + box!.width / 2, box!.y + box!.height * 0.21)
  await expect(page.getByRole('heading', { name: 'הגדרות טקסט' })).toBeVisible()

  await page.getByRole('textbox', { name: 'טקסט' }).fill('טקסט לבדיקת עריכה')
  await page.getByRole('button', { name: 'יישור טקסט' }).click()
  await page.getByRole('button', { name: 'יישור לשמאל' }).click()
  await page.getByRole('button', { name: 'גובה שורה' }).click()
  await page.getByRole('slider', { name: 'גובה שורה' }).fill('35')
  await page.getByRole('button', { name: 'ריווח אותיות' }).click()
  await page.getByRole('slider', { name: 'ריווח אותיות' }).fill('12')
  await page.getByRole('button', { name: 'מילוי טקסט' }).click()
  await page.getByRole('textbox', { name: 'צבע Hex' }).fill('#FF0000')
  await page.getByRole('textbox', { name: 'צבע Hex' }).press('Enter')
  await page.getByRole('slider', { name: 'טקסט מעוגל' }).fill('60')
  await page.getByRole('checkbox', { name: 'קו מתאר' }).click()
  await expect(page.getByRole('checkbox', { name: 'קו מתאר' })).toHaveAttribute(
    'aria-checked',
    'true',
  )

  const zoom = page.getByRole('slider', { name: 'קנה מידה באחוזים' })
  const imageBeforeZoom = await page
    .locator('.lower-canvas')
    .evaluate((element) => (element as HTMLCanvasElement).toDataURL())
  await zoom.fill('150')
  await expect(zoom).toHaveValue('150')
  const imageAfterZoom = await page
    .locator('.lower-canvas')
    .evaluate((element) => (element as HTMLCanvasElement).toDataURL())
  expect(imageAfterZoom).not.toBe(imageBeforeZoom)
  await page.getByRole('button', { name: 'שמירה' }).click()
  const document = await page.evaluate(() => {
    const saved = sessionStorage.getItem('meet-m:invitation-document')
    return saved ? JSON.parse(saved) : null
  })
  expect(document).not.toBeNull()
  const edited = document.objects.filter(
    (object: { text: string }) => object.text === 'טקסט לבדיקת עריכה',
  )
  expect(edited).toHaveLength(1)
  expect(edited[0]).toMatchObject({
    textAlign: 'right',
    direction: 'rtl',
    charSpacing: 120,
    fill: 'rgba(255,0,0,1)',
    curve: 60,
    strokeWidth: 1,
  })
  expect(edited[0].lineHeight).toBeCloseTo(1.35)
  await page.reload()
  await expect(page.getByRole('button', { name: 'שמירה' })).toBeEnabled()
  await expect(page.getByText('טעינת העורך נכשלה. רעננו את הדף ונסו שוב.')).toHaveCount(0)
})

test('narrow desktop keeps footer controls accessible and Latin spacing readable', async ({
  page,
}) => {
  await page.setViewportSize({ width: 900, height: 700 })
  await page.goto('/invitation-design')
  await expect(page.getByRole('button', { name: 'שמירה' })).toBeEnabled()
  const canvas = page.locator('.upper-canvas')
  const box = await canvas.boundingBox()
  expect(box).not.toBeNull()
  await page.mouse.dblclick(box!.x + box!.width / 2, box!.y + box!.height * 0.21)
  await expect(page.getByRole('heading', { name: 'הגדרות טקסט' })).toBeVisible()
  await page.getByRole('button', { name: 'ריווח אותיות' }).click()
  await page.getByRole('slider', { name: 'ריווח אותיות' }).fill('31')
  await page.getByRole('button', { name: 'יישור טקסט' }).click()
  await page.getByRole('button', { name: 'יישור לשמאל' }).click()
  await page.getByRole('button', { name: 'גובה שורה' }).click()
  const verticalSlider = page.getByRole('slider', { name: 'גובה שורה' })
  const sliderBox = await verticalSlider.boundingBox()
  expect(sliderBox!.height).toBeGreaterThan(sliderBox!.width)
  await verticalSlider.fill('34')
  const panelBox = await page
    .getByRole('complementary', { name: 'אפשרויות כלי העריכה' })
    .boundingBox()
  const canvasBox = await canvas.boundingBox()
  const zoomBox = await page.getByRole('button', { name: 'הגדלת תצוגה' }).boundingBox()
  expect(canvasBox!.x + canvasBox!.width).toBeLessThanOrEqual(panelBox!.x)
  expect(zoomBox!.x + zoomBox!.width).toBeLessThanOrEqual(panelBox!.x)
  const undoIcon = await page
    .getByRole('button', { name: 'ביטול הפעולה האחרונה' })
    .locator('img:visible')
    .evaluate((element) => getComputedStyle(element).transform)
  const redoIcon = await page
    .getByRole('button', { name: 'חזרה על הפעולה' })
    .locator('img:visible')
    .evaluate((element) => getComputedStyle(element).transform)
  expect(undoIcon).not.toBe(redoIcon)
  await page.getByRole('button', { name: 'הגדלת תצוגה' }).click()
  await page.getByRole('button', { name: 'חזרה על הפעולה' }).click()
  await page.getByRole('button', { name: 'שמירה' }).click()
  const document = await page.evaluate(() =>
    JSON.parse(sessionStorage.getItem('meet-m:invitation-document') || '{}'),
  )
  const name = document.objects.find((object: { text: string }) => object.text === 'Emma & John')
  expect(name).toMatchObject({ direction: 'ltr', textAlign: 'left', charSpacing: 310 })
})

test('mobile canvas fills the width, opens text on tap, and supports pinch zoom', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/invitation-design')
  await page.addStyleTag({ content: 'nextjs-portal { pointer-events: none !important; }' })
  await expect(page.getByRole('button', { name: 'שמירה' })).toBeEnabled()
  const canvas = page.locator('.upper-canvas')
  const box = await canvas.boundingBox()
  expect(box).not.toBeNull()
  expect(box!.width).toBeGreaterThanOrEqual(358)
  const edgePixels = await page.locator('.lower-canvas').evaluate((element) => {
    const canvas = element as HTMLCanvasElement
    const context = canvas.getContext('2d')
    if (!context) throw new Error('Canvas context is unavailable')
    return [2, canvas.height - 3].map((y) =>
      Array.from(context.getImageData(Math.floor(canvas.width / 2), y, 1, 1).data).slice(0, 3),
    )
  })
  for (const pixel of edgePixels) expect(Math.min(...pixel)).toBeGreaterThan(150)
  await page.touchscreen.tap(box!.x + box!.width / 2, box!.y + box!.height * 0.19)
  await expect(page.getByRole('heading', { name: 'הגדרות טקסט' })).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
  await page.getByRole('button', { name: 'סגירת אפשרויות הכלי' }).click()
  await expect(page.getByRole('button', { name: 'הגדלת תצוגה' })).toBeHidden()
  const beforePinch = await page
    .locator('.lower-canvas')
    .evaluate((element) => (element as HTMLCanvasElement).toDataURL())
  const client = await page.context().newCDPSession(page)
  const x = box!.x + box!.width / 2
  const y = box!.y + box!.height / 2
  await client.send('Input.dispatchTouchEvent', {
    type: 'touchStart',
    touchPoints: [
      { x: x - 30, y },
      { x: x + 30, y },
    ],
  })
  await client.send('Input.dispatchTouchEvent', {
    type: 'touchMove',
    touchPoints: [
      { x: x - 80, y },
      { x: x + 80, y },
    ],
  })
  await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  const afterPinch = await page
    .locator('.lower-canvas')
    .evaluate((element) => (element as HTMLCanvasElement).toDataURL())
  expect(afterPinch).not.toBe(beforePinch)
})

test('mobile editor choices fit the drawer and return to the canvas', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/invitation-design')
  await expect(page.getByRole('button', { name: 'שמירה' })).toBeEnabled()
  await page.getByRole('button', { name: 'תבנית', exact: true }).click()
  const first = await page.getByRole('button', { name: 'תבנית 1' }).boundingBox()
  const third = await page.getByRole('button', { name: 'תבנית 3' }).boundingBox()
  expect(first).not.toBeNull()
  expect(third).not.toBeNull()
  expect(third!.y).toBeGreaterThanOrEqual(first!.y + first!.height)
  await page.getByRole('button', { name: 'תבנית 2' }).click()
  await expect(page.getByRole('heading', { name: /תבניות עבור/ })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'שמירה' })).toBeVisible()

  await page.getByRole('button', { name: 'מדבקה', exact: true }).click()
  await page.getByRole('button', { name: 'הוספת מדבקה פנדה' }).click()
  await expect(page.getByRole('heading', { name: 'הוספת מדבקה' })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'שמירה' })).toBeVisible()
})

test('mobile date and font popups remain inside the viewport', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto(`/create?type=${encodeURIComponent('חתונה')}`)
  await page.getByRole('button', { name: 'בחירת תבנית מספר 1' }).click()
  await page.getByRole('button', { name: 'תאריך האירוע' }).click()
  const calendar = page.getByRole('dialog', { name: 'בחירת תאריך' })
  const calendarBox = await calendar.boundingBox()
  expect(calendarBox).not.toBeNull()
  expect(calendarBox!.x).toBeGreaterThanOrEqual(0)
  expect(calendarBox!.y).toBeGreaterThanOrEqual(0)
  expect(calendarBox!.x + calendarBox!.width).toBeLessThanOrEqual(390)
  expect(calendarBox!.y + calendarBox!.height).toBeLessThanOrEqual(844)
  await calendar
    .getByRole('button', { name: /^\d{4}-\d{2}-\d{2}$/ })
    .first()
    .click()
  await page.getByRole('button', { name: 'שליחה' }).click()
  await expect(page.getByRole('button', { name: 'שמירה' })).toBeEnabled()
  await page.getByRole('button', { name: 'טקסט', exact: true }).click()
  await page.getByRole('button', { name: 'הוספת טקסט' }).click()
  await page.getByRole('combobox', { name: 'סוג פונט' }).click()
  const optionBox = await page.getByRole('option', { name: 'Heebo' }).boundingBox()
  expect(optionBox).not.toBeNull()
  expect(optionBox!.x).toBeGreaterThanOrEqual(0)
  expect(optionBox!.x + optionBox!.width).toBeLessThanOrEqual(390)
  await page.getByRole('option', { name: 'Heebo' }).click()
  await page.getByRole('button', { name: 'ריווח אותיות' }).hover()
  await expect(page.getByRole('tooltip', { name: 'ריווח אותיות' })).toHaveCount(0)
})

test('text controls stay disabled until a text object is selected, with hover labels', async ({
  page,
}) => {
  await page.goto('/invitation-design')
  await expect(page.getByRole('button', { name: 'שמירה' })).toBeEnabled()
  await page.getByRole('button', { name: 'טקסט', exact: true }).click()
  await expect(page.getByRole('textbox', { name: 'טקסט' })).toBeDisabled()
  await expect(page.getByRole('combobox', { name: 'סוג פונט' })).toBeDisabled()
  await expect(page.getByRole('button', { name: 'טקסט מודגש' })).toBeDisabled()
  await expect(page.getByRole('button', { name: 'גובה שורה' })).toBeDisabled()
  await expect(page.getByRole('slider', { name: 'טקסט מעוגל' })).toBeDisabled()
  await expect(page.getByRole('button', { name: 'טקסט מודגש' })).toHaveCSS('opacity', '0.4')
  await page.getByRole('button', { name: 'טקסט מודגש' }).hover()
  await expect(page.getByRole('tooltip', { name: 'טקסט מודגש' })).toBeVisible()
  await expect(page.getByRole('tooltip', { name: 'טקסט מודגש' })).toHaveCSS('position', 'fixed')
  const buttonBox = await page.getByRole('button', { name: 'טקסט מודגש' }).boundingBox()
  const tooltipBox = await page.getByRole('tooltip', { name: 'טקסט מודגש' }).boundingBox()
  expect(buttonBox).not.toBeNull()
  expect(tooltipBox).not.toBeNull()
  expect(
    Math.abs(tooltipBox!.x + tooltipBox!.width / 2 - buttonBox!.x - buttonBox!.width / 2),
  ).toBeLessThan(1)
  expect(tooltipBox!.y + tooltipBox!.height).toBeLessThan(buttonBox!.y)
  const panelForm = page.getByRole('complementary', { name: 'אפשרויות כלי העריכה' }).locator('form')
  const isOverflowing = await panelForm.evaluate(
    (element) => element.scrollWidth > element.clientWidth,
  )
  expect(isOverflowing).toBe(false)
})

test('text popovers close on outside click and Escape', async ({ page }) => {
  await page.goto('/invitation-design')
  await expect(page.getByRole('button', { name: 'שמירה' })).toBeEnabled()
  const box = await page.locator('.upper-canvas').boundingBox()
  expect(box).not.toBeNull()
  await page.mouse.dblclick(box!.x + box!.width / 2, box!.y + box!.height * 0.21)
  const heading = page.getByRole('heading', { name: 'הגדרות טקסט' })

  await page.getByRole('button', { name: 'יישור טקסט' }).click()
  await expect(page.getByRole('button', { name: 'יישור לימין' })).toBeVisible()
  await heading.click()
  await expect(page.getByRole('button', { name: 'יישור לימין' })).toHaveCount(0)

  await page.getByRole('button', { name: 'גובה שורה' }).click()
  await expect(page.getByRole('slider', { name: 'גובה שורה' })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('slider', { name: 'גובה שורה' })).toHaveCount(0)

  await page.getByRole('button', { name: 'ריווח אותיות' }).click()
  await expect(page.getByRole('slider', { name: 'ריווח אותיות' })).toBeVisible()
  await heading.click()
  await expect(page.getByRole('slider', { name: 'ריווח אותיות' })).toHaveCount(0)

  await page.getByRole('button', { name: 'מילוי טקסט' }).click()
  await expect(page.getByRole('textbox', { name: 'צבע Hex' })).toBeVisible()
  await heading.click()
  await expect(page.getByRole('textbox', { name: 'צבע Hex' })).toHaveCount(0)
})

test('eyedropper applies the sampled color to the selected text', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'EyeDropper', {
      configurable: true,
      value: class {
        open() {
          return Promise.resolve({ sRGBHex: '#123456' })
        }
      },
    })
  })
  await page.goto('/invitation-design')
  await expect(page.getByRole('button', { name: 'שמירה' })).toBeEnabled()
  const box = await page.locator('.upper-canvas').boundingBox()
  expect(box).not.toBeNull()
  await page.mouse.dblclick(box!.x + box!.width / 2, box!.y + box!.height * 0.21)
  await page.getByRole('button', { name: 'מילוי טקסט' }).click()
  await page.getByRole('button', { name: 'בחירת צבע מהמסך' }).click()
  await expect(page.getByRole('textbox', { name: 'צבע Hex' })).toHaveValue('#123456')
  await page.getByRole('button', { name: 'שמירה' }).click()
  const document = await page.evaluate(() =>
    JSON.parse(sessionStorage.getItem('meet-m:invitation-document') || '{}'),
  )
  expect(
    document.objects.some((object: { fill: string }) => object.fill === 'rgba(18,52,86,1)'),
  ).toBe(true)
})

test('wheel zoom and dragging the empty canvas pan the invitation', async ({ page }) => {
  await page.goto('/invitation-design')
  await expect(page.getByRole('button', { name: 'שמירה' })).toBeEnabled()
  const box = await page.locator('.upper-canvas').boundingBox()
  expect(box).not.toBeNull()
  const x = box!.x + 20
  const y = box!.y + box!.height / 2
  await page.mouse.move(x, y)
  await page.mouse.wheel(0, -100)
  await expect(page.getByRole('slider', { name: 'קנה מידה באחוזים' })).toHaveValue('110')
  const beforePan = await page
    .locator('.lower-canvas')
    .evaluate((element) => (element as HTMLCanvasElement).toDataURL())
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x + 35, y + 25, { steps: 4 })
  await page.mouse.up()
  const afterPan = await page
    .locator('.lower-canvas')
    .evaluate((element) => (element as HTMLCanvasElement).toDataURL())
  expect(afterPan).not.toBe(beforePan)
})

test('stickers and the background layer survive Save, reload, and template changes', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/invitation-design')
  await page.addStyleTag({ content: 'nextjs-portal { pointer-events: none !important; }' })
  await expect(page.getByRole('button', { name: 'שמירה' })).toBeEnabled()

  await page.getByRole('button', { name: 'מדבקה', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'הוספת מדבקה' })).toBeVisible()
  const canvasImage = page.locator('.lower-canvas')
  const beforeSticker = await canvasImage.evaluate((element) =>
    (element as HTMLCanvasElement).toDataURL(),
  )
  await page.getByRole('searchbox', { name: 'חיפוש מדבקה' }).fill('פנדה')
  await expect(page.getByRole('button', { name: 'הוספת מדבקה פנדה' })).toHaveCount(1)
  await page.getByRole('button', { name: 'הוספת מדבקה פנדה' }).click()
  await expect
    .poll(() => canvasImage.evaluate((element) => (element as HTMLCanvasElement).toDataURL()))
    .not.toBe(beforeSticker)

  await page.getByRole('button', { name: 'רקע', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'שינוי צבע רקע' })).toBeVisible()
  await page.getByRole('textbox', { name: 'צבע Hex' }).fill('#2622A5')
  await page.getByRole('textbox', { name: 'צבע Hex' }).press('Enter')
  await page.getByRole('button', { name: 'שמירה' }).click()

  const first = await page.evaluate(() =>
    JSON.parse(sessionStorage.getItem('meet-m:invitation-document') || '{}'),
  )
  expect(first.page.background.overlay).toMatchObject({ color: '#2622A5', opacity: 0.35 })
  expect(
    first.objects.some((object: { stickerId?: string }) => object.stickerId === 'sticker-02'),
  ).toBe(true)
  expect(first.objects[0]).toMatchObject({ id: 'background-tint', fill: '#2622A5', opacity: 0.35 })

  await page.getByRole('button', { name: 'תבנית', exact: true }).click()
  await page.getByRole('button', { name: 'תבנית 2' }).click()
  await page.getByRole('button', { name: 'שמירה' }).click()
  const switched = await page.evaluate(() =>
    JSON.parse(sessionStorage.getItem('meet-m:invitation-document') || '{}'),
  )
  expect(switched.page.background.overlay).toEqual(first.page.background.overlay)
  await page.reload()
  await page.addStyleTag({ content: 'nextjs-portal { pointer-events: none !important; }' })
  await expect(page.getByRole('button', { name: 'שמירה' })).toBeEnabled()
  await page.getByRole('button', { name: 'רקע', exact: true }).click()
  await page.getByRole('button', { name: 'שמירה' }).click()
  const afterReload = await page.evaluate(() =>
    JSON.parse(sessionStorage.getItem('meet-m:invitation-document') || '{}'),
  )
  expect(afterReload.page.background.overlay).toEqual(first.page.background.overlay)
  await expect(page.getByRole('textbox', { name: 'צבע Hex' })).toHaveValue('#2622A5')
  const restored = await page.evaluate(() =>
    JSON.parse(sessionStorage.getItem('meet-m:invitation-document') || '{}'),
  )
  expect(restored.templateId).toBe('template-2')
  expect(restored.page.background.overlay).toEqual(first.page.background.overlay)
  expect(
    restored.objects.some((object: { stickerId?: string }) => object.stickerId === 'sticker-02'),
  ).toBe(true)

  await page.setViewportSize({ width: 390, height: 844 })
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
  await page.getByRole('button', { name: 'מדבקה', exact: true }).click()
  await expect(page.getByRole('searchbox', { name: 'חיפוש מדבקה' })).toBeVisible()
  const lastSticker = await page
    .getByRole('button', { name: 'הוספת מדבקה אימוג׳י שמח' })
    .boundingBox()
  expect(lastSticker).not.toBeNull()
  expect(lastSticker!.x + lastSticker!.width).toBeLessThanOrEqual(390)
})
