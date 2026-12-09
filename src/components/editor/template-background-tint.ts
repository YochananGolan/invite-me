import { FabricImage, filters, type Canvas } from 'fabric'
import type { BackgroundTint } from './editor-background-panel'

const appliedTints = new WeakMap<FabricImage, string>()

/** Tint the template's pixels, preserving layer order and user media colors. */
export function applyTemplateBackgroundTint(canvas: Canvas, tint: BackgroundTint): void {
  for (const object of canvas.getObjects()) {
    if (!(object instanceof FabricImage)) continue
    const id = String(object.get('id'))
    const isTemplateArtwork =
      id.startsWith('template-decoration-') ||
      id.startsWith('template-foreground-') ||
      Boolean(object.get('photoSlotId'))
    const shouldTint = isTemplateArtwork && !object.get('assetId') && tint.opacity > 0
    const key = shouldTint ? `${tint.color}:${tint.opacity}` : ''
    if ((appliedTints.get(object) ?? '') === key) continue

    // Passing derived filters directly leaves serialized image filters untouched.
    // Linear RGB tint preserves alpha and matches the overlay on the base background,
    // including where transparent decorative layers overlap one another.
    object.applyFilters(
      shouldTint
        ? [
            ...object.filters,
            new filters.BlendColor({ color: tint.color, alpha: tint.opacity, mode: 'tint' }),
          ]
        : object.filters,
    )
    appliedTints.set(object, key)
  }
}
