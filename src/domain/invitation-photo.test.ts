import { describe, expect, it } from 'vitest'
import {
  DEFAULT_PHOTO_CROP,
  isPhotoCrop,
  photoPlacement,
  type TemplatePhoto,
} from './invitation-photo'

const frame: TemplatePhoto = {
  id: 'photo',
  source: '/photo.png',
  x: 0,
  y: 0,
  width: 400,
  height: 300,
  feather: 0.16,
}
describe('template photo crop', () => {
  it('moves a photo across the frame even when its width exactly matches the frame', () => {
    const left = photoPlacement(400, 600, frame, { zoom: 1, x: -1, y: 0 })
    const right = photoPlacement(400, 600, frame, { zoom: 1, x: 1, y: 0 })
    expect(left.x).toBe(-200)
    expect(right.x).toBe(200)
    expect(right.x - left.x).toBe(frame.width)
    expect(right.width).toBe(left.width)
  })
  it('allows vertical movement when the photo height matches the frame', () => {
    expect(photoPlacement(800, 400, frame, { zoom: 1, x: 0, y: -1 }).y).toBe(-150)
    expect(photoPlacement(800, 400, frame, { zoom: 1, x: 0, y: 1 }).y).toBe(150)
  })
  it('allows shrinking to ten percent and keeps the photo centred without distortion', () => {
    const crop = { zoom: 0.1, x: 0, y: 0 }
    expect(isPhotoCrop(crop)).toBe(true)
    expect(isPhotoCrop({ ...crop, zoom: 0.09 })).toBe(false)
    const placement = photoPlacement(800, 400, frame, crop)
    expect(placement.x).toBe(170)
    expect(placement.y).toBe(135)
    expect(placement.width).toBeCloseTo(60)
    expect(placement.height).toBeCloseTo(30)
  })
  it('covers the frame without stretching either landscape or portrait photos', () => {
    expect(photoPlacement(800, 400, frame, DEFAULT_PHOTO_CROP)).toEqual({
      x: -100,
      y: 0,
      width: 600,
      height: 300,
    })
    expect(photoPlacement(200, 400, frame, DEFAULT_PHOTO_CROP)).toEqual({
      x: 0,
      y: -250,
      width: 400,
      height: 800,
    })
  })
  it('keeps crop edges within the image after zoom and repositioning', () => {
    for (const x of [-1, 0, 1])
      for (const y of [-1, 0, 1]) {
        const p = photoPlacement(800, 400, frame, { zoom: 3, x, y })
        expect(p.x).toBeLessThanOrEqual(0)
        expect(p.y).toBeLessThanOrEqual(0)
        expect(p.x + p.width).toBeGreaterThanOrEqual(frame.width)
        expect(p.y + p.height).toBeGreaterThanOrEqual(frame.height)
      }
  })
  it('rejects malformed persisted crop settings', () => {
    for (const value of [
      null,
      {},
      { zoom: 0, x: 0, y: 0 },
      { zoom: 4, x: 0, y: 0 },
      { zoom: 1, x: 2, y: 0 },
      { zoom: 1, x: 0, y: NaN },
    ])
      expect(isPhotoCrop(value)).toBe(false)
    expect(isPhotoCrop({ zoom: 2.25, x: -0.5, y: 0.7 })).toBe(true)
  })
})
