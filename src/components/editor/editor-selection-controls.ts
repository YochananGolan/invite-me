import { Control, Textbox, controlsUtils, type FabricObject } from 'fabric'

const BLUE = '#006EA4'
const ACTION_SIZE = 25

async function loadIcon(source: string): Promise<HTMLImageElement> {
  const image = new window.Image()
  image.src = source
  await image.decode()
  return image
}

/** Screen-pixel control geometry from Figma 931:130877, independent of canvas zoom. */
export async function createSelectionStyler(
  onLayers: (object: FabricObject) => void,
): Promise<(object: FabricObject) => void> {
  const [rotate, layers] = await Promise.all([
    loadIcon('/editor/selection-rotate.svg'),
    loadIcon('/editor/selection-layers.svg'),
  ])
  const iconRenderer =
    (image: HTMLImageElement): Control['render'] =>
    (context, left, top) => {
      context.drawImage(
        image,
        left - ACTION_SIZE / 2,
        top - ACTION_SIZE / 2,
        ACTION_SIZE,
        ACTION_SIZE,
      )
    }
  const pillRenderer: Control['render'] = (context, left, top, _style, object) => {
    context.save()
    context.translate(left, top)
    context.rotate((object.angle * Math.PI) / 180)
    context.fillStyle = '#FFFFFF'
    context.strokeStyle = BLUE
    context.lineWidth = 1
    context.beginPath()
    context.roundRect(-7.5, -2.5, 15, 5, 2.5)
    context.fill()
    context.stroke()
    context.restore()
  }
  return (object): void => {
    if (!object.selectable) return
    object.set({
      borderColor: BLUE,
      borderScaleFactor: 1,
      cornerColor: '#FFFFFF',
      cornerStrokeColor: BLUE,
      transparentCorners: false,
      cornerStyle: 'circle',
      cornerSize: 8,
      touchCornerSize: 24,
      padding: 8,
      borderOpacityWhenMoving: 1,
    })
    const controls =
      object instanceof Textbox
        ? controlsUtils.createTextboxDefaultControls()
        : controlsUtils.createObjectDefaultControls()
    for (const key of ['mt', 'mb'] as const) {
      controls[key].render = pillRenderer
      controls[key].sizeX = 15
      controls[key].sizeY = 5
    }
    // Preserve textbox side-resizing actions, without extra handles absent from the design.
    controls.ml.visible = false
    controls.mr.visible = false
    controls.mtr = new Control({
      x: 0,
      y: 0.5,
      offsetX: -16,
      offsetY: 23.5,
      sizeX: ACTION_SIZE,
      sizeY: ACTION_SIZE,
      touchSizeX: 32,
      touchSizeY: 32,
      actionName: 'rotate',
      actionHandler: controlsUtils.rotationWithSnapping,
      cursorStyle: 'crosshair',
      render: iconRenderer(rotate),
    })
    object.controls = {
      ...controls,
      layers: new Control({
        x: 0,
        y: 0.5,
        offsetX: 16,
        offsetY: 23.5,
        sizeX: ACTION_SIZE,
        sizeY: ACTION_SIZE,
        touchSizeX: 32,
        touchSizeY: 32,
        cursorStyle: 'pointer',
        render: iconRenderer(layers),
        mouseUpHandler: (_event, transform) => {
          onLayers(transform.target)
          return true
        },
      }),
    }
    object.setCoords()
  }
}
