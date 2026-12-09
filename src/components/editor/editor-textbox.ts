import { classRegistry, FabricText, Textbox } from 'fabric'
import { makeCircularTextPath } from './circular-text-path'
import { visualGraphemeOrder } from './visual-grapheme-order'

const textSizing = new WeakMap<EditorTextbox, { text: string; fitsContent: boolean }>()

/** Keep logical RTL text intact while placing its glyphs along a Fabric path. */
export class EditorTextbox extends Textbox {
  constructor(text: string, options: ConstructorParameters<typeof Textbox>[1] = {}) {
    // Draw the fill last so even a thick outline cannot cover the letters.
    // Apply this when restoring saved objects as well as when creating new text.
    super(text, { ...options, paintFirst: 'stroke' })
  }

  override _splitTextIntoLines(text: string): ReturnType<Textbox['_splitTextIntoLines']> {
    // Editor lines break only at explicit newlines, regardless of the selection width.
    return FabricText.prototype._splitTextIntoLines.call(this, text)
  }

  override initDimensions(): void {
    if (!this.initialized) return
    const previous = textSizing.get(this)
    const fitsContent =
      previous?.fitsContent === true || (previous !== undefined && previous.text !== this.text)
    const preserveCenter = Boolean(this.path) || this.get('curve') !== undefined
    const center = preserveCenter ? this.getRelativeCenterPoint() : null
    super.initDimensions()
    if (this.path) {
      const textHeight = this.calcTextHeight()
      const width = Math.max(this.fontSize, this.calcTextWidth())
      const curve = Number(this.get('curve') ?? 50)
      this.path = makeCircularTextPath(width, curve)
      this.pathAlign = 'center'
      this.setPathInfo()
      this._clearCache()
      this.width = width
      this.height = (this.path?.height ?? 0) * 2 + textHeight
      // Recompute glyph positions for the new path before rendering or editing.
      for (let index = 0; index < this._textLines.length; index++) this.getLineWidth(index)
    } else if (preserveCenter) {
      this.width = Math.max(this.fontSize, this.calcTextWidth())
    } else {
      // Preserve Figma's initial text columns; after editing, fit both growth and deletion.
      this.width = Math.max(fitsContent ? this.minWidth : this.width, this.calcTextWidth())
    }
    textSizing.set(this, { text: this.text, fitsContent })
    if (center) this.setPositionByOrigin(center, 'center', 'center')
    this.dirty = true
  }

  override _renderChar(
    method: 'fillText' | 'strokeText',
    context: CanvasRenderingContext2D,
    lineIndex: number,
    charIndex: number,
    char: string,
    left: number,
    top: number,
  ): void {
    if (!this.path) {
      super._renderChar(method, context, lineIndex, charIndex, char, left, top)
      return
    }
    // Fabric passes a left-edge coordinate on paths even when the RTL context
    // is right-aligned. That shifts every glyph by its own width and overlaps letters.
    const alignment = context.textAlign
    context.textAlign = 'left'
    try {
      super._renderChar(method, context, lineIndex, charIndex, char, left, top)
    } finally {
      context.textAlign = alignment
    }
  }

  override _measureLine(lineIndex: number): { width: number; numOfSpaces: number } {
    // Path side controls glyph rotation in Fabric; the editor always keeps letters upright.
    if (this.path) this.pathSide = 'left'
    const measured = super._measureLine(lineIndex)
    const segments = this.path?.segmentsInfo
    const length = segments?.[segments.length - 1]?.length
    const line = this._textLines[lineIndex]
    const bounds = this.__charBounds[lineIndex]
    if (length === undefined || !line || !bounds) return measured

    // Keep the middle of the string at the midpoint of the arc for both LTR and RTL.
    const order = visualGraphemeOrder(line, this.direction)
    const firstIndex = order[0]
    const lastIndex = order[order.length - 1]
    if (firstIndex === undefined || lastIndex === undefined) return measured
    const firstWidth = bounds[firstIndex]?.kernedWidth ?? 0
    const lastWidth = bounds[lastIndex]?.kernedWidth ?? 0
    // Different end-glyph widths must not tilt the arc to one side.
    let distance = (length - measured.width) / 2 + (lastWidth - firstWidth) / 4
    for (const index of order) {
      const glyph = bounds[index]
      if (!glyph) continue
      // Fabric adds half the glyph width; its center stays inside the arc even
      // when a wide first letter starts slightly before the path's endpoint.
      super._setGraphemeOnPath(distance, glyph)
      // Explicit newlines remain separate, while automatic wrapping is disabled.
      glyph.renderTop =
        (glyph.renderTop ?? 0) +
        (lineIndex - (this._textLines.length - 1) / 2) * this.getHeightOfLine(lineIndex)
      distance += glyph.kernedWidth
    }
    return measured
  }
}

// Preserve the existing document type so old saves and undo use the same fix.
classRegistry.setClass(EditorTextbox, 'Textbox')
classRegistry.setClass(EditorTextbox, 'textbox')
