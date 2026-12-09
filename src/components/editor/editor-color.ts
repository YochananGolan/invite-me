export interface HsvColor {
  hue: number
  saturation: number
  value: number
}

export function hexToHsv(hex: string): HsvColor {
  const digits = hex.replace('#', '').padEnd(6, '0').slice(0, 6)
  const red = parseInt(digits.slice(0, 2), 16) / 255
  const green = parseInt(digits.slice(2, 4), 16) / 255
  const blue = parseInt(digits.slice(4, 6), 16) / 255
  const max = Math.max(red, green, blue)
  const min = Math.min(red, green, blue)
  const delta = max - min
  let hue = 0
  if (delta && max === red) hue = ((green - blue) / delta) % 6
  else if (delta && max === green) hue = (blue - red) / delta + 2
  else if (delta) hue = (red - green) / delta + 4
  return {
    hue: (hue * 60 + 360) % 360,
    saturation: max === 0 ? 0 : delta / max,
    value: max,
  }
}

export function hsvToHex({ hue, saturation, value }: HsvColor): string {
  const chroma = value * saturation
  const segment = (((hue % 360) + 360) % 360) / 60
  const secondary = chroma * (1 - Math.abs((segment % 2) - 1))
  const match =
    segment < 1
      ? [chroma, secondary, 0]
      : segment < 2
        ? [secondary, chroma, 0]
        : segment < 3
          ? [0, chroma, secondary]
          : segment < 4
            ? [0, secondary, chroma]
            : segment < 5
              ? [secondary, 0, chroma]
              : [chroma, 0, secondary]
  const offset = value - chroma
  return `#${match
    .map((channel) =>
      Math.round((channel + offset) * 255)
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')}`.toUpperCase()
}

export function normalizeHex(value: string): string | null {
  const candidate = value.trim().replace(/^#/, '')
  if (!/^[0-9a-fA-F]{6}$/.test(candidate)) return null
  return `#${candidate.toUpperCase()}`
}
