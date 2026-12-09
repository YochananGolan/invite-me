import { describe, expect, it } from 'vitest'
import { detectImageMime, readImageDimensions, validateImageDimensions } from './invitation-media'

describe('invitation image validation', () => {
  it('recognizes supported signatures instead of trusting the extension', () => {
    expect(detectImageMime(new Uint8Array([255, 216, 255]))).toBe('image/jpeg')
    expect(detectImageMime(new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]))).toBe('image/png')
    expect(detectImageMime(new TextEncoder().encode('RIFFxxxxWEBP'))).toBe('image/webp')
    expect(detectImageMime(new TextEncoder().encode('<svg>'))).toBeNull()
    expect(detectImageMime(new TextEncoder().encode('GIF89a'))).toBeNull()
  })
  it.each([
    [0, 200],
    [31, 200],
    [9000, 100],
    [6000, 6000],
    [NaN, 100],
  ])('rejects unsafe dimensions %s by %s', (w, h) => {
    expect(() => validateImageDimensions(w, h)).toThrow('dimensions')
  })
  it('allows normal portrait and landscape images', () => {
    expect(() => validateImageDimensions(4000, 6000)).not.toThrow()
    expect(() => validateImageDimensions(1600, 900)).not.toThrow()
  })
  it('reads PNG dimensions before decoding and rejects truncated headers', () => {
    const bytes = new Uint8Array(24)
    const view = new DataView(bytes.buffer)
    view.setUint32(16, 1200)
    view.setUint32(20, 1800)
    expect(readImageDimensions(bytes, 'image/png')).toEqual({ width: 1200, height: 1800 })
    expect(() => readImageDimensions(new Uint8Array(2), 'image/png')).toThrow('decode')
  })
  it('rejects animated WebP files', () => {
    const bytes = new Uint8Array(30)
    bytes.set(new TextEncoder().encode('VP8X'), 12)
    bytes[20] = 2
    expect(() => readImageDimensions(bytes, 'image/webp')).toThrow('format')
  })
})
