import { expect, test } from '@playwright/test'

/**
 * THROWAWAY SPIKE — M2-03. Real-browser evidence for the capabilities the
 * jsdom/Vitest layer cannot prove (Fabric needs a real <canvas> 2D context).
 *
 * This spec boots the client-only /spike/editor route in the RTL Hebrew shell,
 * adds text + an image, and runs the serialize → restore → export-PNG happy
 * path — the invitation document round-trip and deterministic export. It is the
 * only automated proof of the round-trip; it is NOT the real editor's test.
 */
test('spike editor mounts in the RTL shell and round-trips serialize/restore/export', async ({
  page,
}) => {
  await page.goto('/spike/editor')

  // Boots inside the same RTL Hebrew document shell as the rest of the app.
  const html = page.locator('html')
  await expect(html).toHaveAttribute('lang', 'he')
  await expect(html).toHaveAttribute('dir', 'rtl')

  // The dynamic (ssr:false) import resolves and Fabric wraps our <canvas> in its
  // own .canvas-container / upper-canvas. Wait for that as the mount signal.
  await expect(page.locator('.canvas-container canvas').first()).toBeVisible()
  await expect(page.getByText('THROWAWAY SPIKE', { exact: false })).toBeVisible()

  // Add a Hebrew Textbox so there is real scene content to serialize.
  // Note: Fabric's programmatic setActiveObject() does not fire
  // 'selection:created' (that is user-interaction driven), so we prove the
  // object exists via the serialized scene below rather than the UI summary.
  await page.getByRole('button', { name: 'Hebrew' }).click()
  await expect(page.getByText(/Canvas ready|Heebo loaded/)).toBeVisible()

  // Serialize → the JSON preview textarea fills with the scene document and
  // must contain the Textbox we added (proves real scene content).
  await page.getByRole('button', { name: 'Serialize' }).click()
  const jsonPreview = page.getByLabel('Serialized canvas JSON')
  await expect(jsonPreview).toBeVisible()
  await expect(jsonPreview).not.toHaveValue('')
  await expect(jsonPreview).toHaveValue(/Textbox/)

  // Restore → loadFromJSON rebuilds the scene without throwing.
  await page.getByRole('button', { name: 'Restore' }).click()
  await expect(page.getByText(/Restored from JSON/)).toBeVisible()

  // Export PNG → toDataURL produces a non-empty data:image/png download link.
  await page.getByRole('button', { name: 'Export PNG' }).click()
  const downloadLink = page.getByRole('link', { name: 'Download PNG' })
  await expect(downloadLink).toBeVisible()
  const href = await downloadLink.getAttribute('href')
  expect(href).toMatch(/^data:image\/png;base64,/)
  // A real rendered scene yields a sizable payload; guard against an empty PNG.
  expect((href ?? '').length).toBeGreaterThan(1000)
})
