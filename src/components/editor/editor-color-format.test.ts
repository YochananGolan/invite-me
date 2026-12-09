import { describe, expect, it } from 'vitest'
import { formatEditorColor, parseEditorColor } from './editor-color-format'

describe('editor color formats', () => {
  it('converts the same color between HEX, RGB and HSL', () => {
    expect(formatEditorColor('#FF0000', 'rgb')).toBe('rgb(255,0,0)')
    expect(formatEditorColor('#FF0000', 'hsl')).toBe('hsl(0,100%,50%)')
    expect(parseEditorColor('rgb(255, 0, 0)', 'rgb')).toBe('#FF0000')
    expect(parseEditorColor('hsl(120, 100%, 50%)', 'hsl')).toBe('#00FF00')
    expect(parseEditorColor('336699', 'hex')).toBe('#336699')
  })
  it('rejects malformed or out-of-range input instead of silently changing the color', () => {
    expect(parseEditorColor('rgb(256, 0, 0)', 'rgb')).toBeNull()
    expect(parseEditorColor('hsl(0, 101%, 50%)', 'hsl')).toBeNull()
    expect(parseEditorColor('red', 'rgb')).toBeNull()
    expect(parseEditorColor('#GG0000', 'hex')).toBeNull()
  })
})
