import type { Canvas, FabricObject } from 'fabric'
import { getTemplateDecoration } from '@/domain/invitation-templates'

export const BACKGROUND_TINT_ID = 'background-tint'

function isBackgroundLayer(object: FabricObject): boolean {
  const id = String(object.get('id'))
  if (id === BACKGROUND_TINT_ID) return true
  const prefix = 'template-decoration-'
  return id.startsWith(prefix) && Boolean(getTemplateDecoration(id.slice(prefix.length))?.isLocked)
}

/** Keep the color overlay and locked template backgrounds below all editable objects. */
export function normalizeBackgroundOrder(canvas: Canvas): number {
  const backgrounds = canvas.getObjects().filter(isBackgroundLayer)
  const tint = backgrounds.find((object) => object.get('id') === BACKGROUND_TINT_ID)
  const ordered = tint ? [tint, ...backgrounds.filter((object) => object !== tint)] : backgrounds
  ordered.forEach((object, index) => canvas.moveObjectTo(object, index))
  return ordered.length
}
