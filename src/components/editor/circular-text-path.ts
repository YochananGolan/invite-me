import { Path } from 'fabric'

/** Use text advance as arc length so changing curvature never stretches the glyphs. */
export function makeCircularTextPath(width: number, curve: number): Path | undefined {
  const bend = Math.max(-1, Math.min(1, (curve - 50) / 50))
  if (!bend) return undefined

  const angle = Math.abs(bend) * Math.PI * 2
  const radius = Math.max(1, width) / angle
  const halfAngle = angle / 2
  const halfChord = radius * Math.sin(halfAngle)
  const edgeY = Math.sign(bend) * radius * (1 - Math.cos(halfAngle))
  const sweep = bend > 0 ? 1 : 0
  // Two arcs can close a complete circle; a single SVG arc with coinciding
  // endpoints would disappear at the slider extremes.
  const path = new Path(
    `M ${-halfChord} ${edgeY} A ${radius} ${radius} 0 0 ${sweep} 0 0 A ${radius} ${radius} 0 0 ${sweep} ${halfChord} ${edgeY}`,
    { visible: false },
  )
  // Keep the middle letters on their original horizontal axis.
  path.pathOffset.y = 0
  return path
}
