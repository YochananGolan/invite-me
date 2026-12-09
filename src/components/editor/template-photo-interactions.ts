import type { Canvas, FabricObject, Point } from 'fabric'

const CLICK_DISTANCE = 8
const HOVER_WIDTH_RATIO = 0.5
const HOVER_HEIGHT_RATIO = 0.65

export interface PhotoHoverBounds {
  left: number
  top: number
  width: number
  height: number
}

function photoBounds(canvas: Canvas, photo: FabricObject): PhotoHoverBounds {
  const points = photo.getCoords().map((point) => point.transform(canvas.viewportTransform))
  const left = Math.min(...points.map((point) => point.x))
  const top = Math.min(...points.map((point) => point.y))
  const width = Math.max(...points.map((point) => point.x)) - left
  const height = Math.max(...points.map((point) => point.y)) - top
  return {
    left: left + (width * (1 - HOVER_WIDTH_RATIO)) / 2,
    top: top + (height * (1 - HOVER_HEIGHT_RATIO)) / 2,
    width: width * HOVER_WIDTH_RATIO,
    height: height * HOVER_HEIGHT_RATIO,
  }
}

function containsPoint(bounds: PhotoHoverBounds, point: { x: number; y: number }): boolean {
  return (
    point.x >= bounds.left &&
    point.x <= bounds.left + bounds.width &&
    point.y >= bounds.top &&
    point.y <= bounds.top + bounds.height
  )
}

/** Keep transient photo feedback and pointer gestures outside the saved document. */
export function bindTemplatePhotoInteractions(
  canvas: Canvas,
  onHover: (bounds: PhotoHoverBounds | null) => void,
  onActivate: (photo: FabricObject) => void,
  canActivate: () => boolean,
): () => void {
  let hovered: FabricObject | undefined
  let pointer: Point | null = null
  let lastBounds: PhotoHoverBounds | null = null
  let press: { target: FabricObject; point: Point; hasMoved: boolean } | null = null
  const cancelMultiTouch = (event: TouchEvent): void => {
    if (event.touches.length > 1) press = null
  }
  canvas.upperCanvasEl.addEventListener('touchstart', cancelMultiTouch, { passive: true })
  // Fabric must use the same region for selection as the visible hover boundary.
  const originalTransparencyCheck = canvas.isTargetTransparent
  canvas.isTargetTransparent = (object, x, y) => {
    if (object.get('photoSlotId') && !containsPoint(photoBounds(canvas, object), { x, y }))
      return true
    return originalTransparencyCheck.call(canvas, object, x, y)
  }

  const updateHover = (): void => {
    let bounds: PhotoHoverBounds | null = null
    if (hovered && pointer && canvas.getObjects().includes(hovered)) {
      const region = photoBounds(canvas, hovered)
      if (containsPoint(region, pointer)) bounds = region
    }
    if (
      bounds?.left === lastBounds?.left &&
      bounds?.top === lastBounds?.top &&
      bounds?.width === lastBounds?.width &&
      bounds?.height === lastBounds?.height
    )
      return
    lastBounds = bounds
    onHover(bounds)
  }

  const dispose = [
    canvas.on('mouse:over', ({ e, target }) => {
      hovered = target?.get('photoSlotId') ? target : undefined
      pointer = canvas.getViewportPoint(e)
      updateHover()
    }),
    canvas.on('mouse:out', () => {
      hovered = undefined
      pointer = null
      updateHover()
    }),
    canvas.on('after:render', updateHover),
    canvas.on('mouse:down', ({ e, target }) => {
      const point = canvas.getViewportPoint(e)
      press =
        target?.get('photoSlotId') &&
        containsPoint(photoBounds(canvas, target), point) &&
        canActivate() &&
        !('button' in e && e.button !== 0)
          ? { target, point, hasMoved: false }
          : null
    }),
    canvas.on('mouse:move', ({ e, target }) => {
      pointer = canvas.getViewportPoint(e)
      hovered = target?.get('photoSlotId') ? target : undefined
      updateHover()
      if (hovered && !('buttons' in e && e.buttons))
        canvas.setCursor(lastBounds ? 'pointer' : canvas.defaultCursor)
      if (press && pointer.distanceFrom(press.point) >= CLICK_DISTANCE) press.hasMoved = true
    }),
    canvas.on('mouse:up', ({ e, target }) => {
      const click = press
      press = null
      if (
        click &&
        target === click.target &&
        !click.hasMoved &&
        canvas.getViewportPoint(e).distanceFrom(click.point) < CLICK_DISTANCE &&
        containsPoint(photoBounds(canvas, click.target), canvas.getViewportPoint(e)) &&
        canActivate()
      ) {
        // The dialog edits the photo; its canvas selection must not remain behind it.
        hovered = undefined
        pointer = null
        updateHover()
        canvas.discardActiveObject()
        canvas.requestRenderAll()
        onActivate(click.target)
      }
    }),
  ]
  return () => {
    canvas.isTargetTransparent = originalTransparencyCheck
    canvas.upperCanvasEl.removeEventListener('touchstart', cancelMultiTouch)
    dispose.forEach((unsubscribe) => unsubscribe())
  }
}
