import { afterEach, describe, expect, it, vi } from 'vitest'
import { classRegistry, Textbox, type GraphemeBBox } from 'fabric'
import { EditorTextbox } from './editor-textbox'
import { visualGraphemeOrder } from './visual-grapheme-order'

vi.mock('./visual-grapheme-order', () => ({ visualGraphemeOrder: vi.fn() }))
afterEach(() => vi.restoreAllMocks())

describe('curved text direction', () => {
  it('draws path glyphs from their left edge and restores the RTL context afterwards', () => {
    const context = { textAlign: 'right' } as CanvasRenderingContext2D
    const render = vi.spyOn(Textbox.prototype, '_renderChar').mockImplementation((_method, ctx) => {
      expect(ctx.textAlign).toBe('left')
    })
    const text = Object.assign(Object.create(EditorTextbox.prototype), {
      path: {},
    }) as EditorTextbox
    text._renderChar('fillText', context, 0, 0, 'א', -12, 0)
    expect(render).toHaveBeenCalledOnce()
    expect(context.textAlign).toBe('right')
  })

  it('preserves right-aligned whole-line rendering for straight RTL text', () => {
    const context = { textAlign: 'right' } as CanvasRenderingContext2D
    vi.spyOn(Textbox.prototype, '_renderChar').mockImplementation((_method, ctx) => {
      expect(ctx.textAlign).toBe('right')
    })
    const text = Object.create(EditorTextbox.prototype) as EditorTextbox
    text._renderChar('fillText', context, 0, 0, 'לב', 0, 0)
  })
  it('places RTL glyphs in browser visual order without changing the logical text', () => {
    vi.spyOn(Textbox.prototype, '_measureLine').mockReturnValue({ width: 40, numOfSpaces: 0 })
    const renderGlyph = vi
      .spyOn(Textbox.prototype, '_setGraphemeOnPath')
      .mockImplementation(() => {})
    vi.spyOn(Textbox.prototype, 'getHeightOfLine').mockReturnValue(24)
    vi.mocked(visualGraphemeOrder).mockReturnValue([1, 0])
    const first = { kernedWidth: 20 } as GraphemeBBox
    const second = { kernedWidth: 20 } as GraphemeBBox
    const text = Object.assign(Object.create(EditorTextbox.prototype), {
      direction: 'rtl',
      text: 'לב',
      textAlign: 'center',
      pathStartOffset: 0,
      path: { segmentsInfo: [{ length: 100 }] },
      _textLines: [['ל', 'ב']],
      __charBounds: [[first, second]],
    }) as EditorTextbox

    text._measureLine(0)

    expect(renderGlyph).toHaveBeenNthCalledWith(1, 30, second)
    expect(renderGlyph).toHaveBeenNthCalledWith(2, 50, first)
    expect(text.text).toBe('לב')
    expect(text.pathSide).toBe('left')
  })

  it('leaves straight text measurement to Fabric', () => {
    const measured = { width: 40, numOfSpaces: 1 }
    vi.spyOn(Textbox.prototype, '_measureLine').mockReturnValue(measured)
    const text = Object.assign(Object.create(EditorTextbox.prototype), {
      _textLines: [],
      __charBounds: [],
    }) as EditorTextbox
    expect(text._measureLine(0)).toBe(measured)
  })

  it('restores existing text documents using the corrected layout', () => {
    expect(classRegistry.getClass('Textbox')).toBe(EditorTextbox)
    expect(classRegistry.getClass('textbox')).toBe(EditorTextbox)
  })
})
