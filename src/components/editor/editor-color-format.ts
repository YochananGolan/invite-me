import { Color } from 'fabric'
import { normalizeHex } from './editor-color'

export type EditorColorFormat = 'hex' | 'rgb' | 'hsl'

export function formatEditorColor(hex: string, format: EditorColorFormat): string {
  const color = new Color(hex)
  return format === 'hex' ? hex.toUpperCase() : format === 'rgb' ? color.toRgb() : color.toHsl()
}

export function parseEditorColor(value: string, format: EditorColorFormat): string | null {
  if (format === 'hex') return normalizeHex(value)
  const source = value.trim().replace(format === 'rgb' ? /^rgb\((.*)\)$/i : /^hsl\((.*)\)$/i, '$1')
  const match =
    format === 'rgb'
      ? source.match(/^(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})$/)
      : source.match(/^(\d+(?:\.\d+)?)\s*,\s*(\d+(?:\.\d+)?)%\s*,\s*(\d+(?:\.\d+)?)%$/)
  if (!match) return null
  const channels = match.slice(1).map(Number)
  const limits = format === 'rgb' ? [255, 255, 255] : [360, 100, 100]
  if (channels.some((channel, index) => channel > (limits[index] ?? 0))) return null
  const parsed = new Color(`${format}(${source})`)
  return parsed.isUnrecognised ? null : `#${parsed.toHex()}`
}
