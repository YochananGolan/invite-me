const MAX_CACHED_LINES = 128
const lineOrders = new Map<string, number[]>()

/** Use the browser's Unicode bidi implementation, including mixed numbers and Latin runs. */
export function visualGraphemeOrder(graphemes: string[], direction: string): number[] {
  const text = graphemes.join('')
  const key = `${direction}\0${text}`
  const cached = lineOrders.get(key)
  if (cached) return cached

  const line = document.createElement('span')
  line.dir = direction
  line.textContent = text
  Object.assign(line.style, {
    position: 'fixed',
    left: '-10000px',
    top: '0',
    visibility: 'hidden',
    whiteSpace: 'pre',
    unicodeBidi: 'isolate',
    font: '16px sans-serif',
    pointerEvents: 'none',
  })
  line.setAttribute('aria-hidden', 'true')
  document.body.appendChild(line)
  try {
    const node = line.firstChild
    if (!node) return []
    const range = document.createRange()
    let offset = 0
    const positions = graphemes.map((grapheme, index) => {
      range.setStart(node, offset)
      offset += grapheme.length
      range.setEnd(node, offset)
      return { index, left: range.getBoundingClientRect().left }
    })
    const order = positions
      .sort((a, b) => a.left - b.left || a.index - b.index)
      .map(({ index }) => index)
    if (lineOrders.size >= MAX_CACHED_LINES) lineOrders.clear()
    lineOrders.set(key, order)
    return order
  } finally {
    line.remove()
  }
}
