export interface PhotoCrop {
  zoom: number
  x: number
  y: number
}

export interface TemplatePhoto {
  id: string
  source: string
  x: number
  y: number
  width: number
  height: number
  feather: number
}

export const DEFAULT_PHOTO_CROP: PhotoCrop = { zoom: 1, x: 0, y: 0 }
export const MIN_PHOTO_ZOOM = 0.1
export const MAX_PHOTO_ZOOM = 3

export function isPhotoCrop(value: unknown): value is PhotoCrop {
  if (!value || typeof value !== 'object') return false
  const crop = value as Partial<PhotoCrop>
  return (
    typeof crop.zoom === 'number' &&
    Number.isFinite(crop.zoom) &&
    crop.zoom >= MIN_PHOTO_ZOOM &&
    crop.zoom <= MAX_PHOTO_ZOOM &&
    typeof crop.x === 'number' &&
    Number.isFinite(crop.x) &&
    Math.abs(crop.x) <= 1 &&
    typeof crop.y === 'number' &&
    Number.isFinite(crop.y) &&
    Math.abs(crop.y) <= 1
  )
}

/** At zoom 1 cover the frame; smaller scales reveal the background without stretching. */
export function photoPlacement(
  width: number,
  height: number,
  frame: TemplatePhoto,
  crop: PhotoCrop,
): { x: number; y: number; width: number; height: number } {
  const scale = Math.max(frame.width / width, frame.height / height) * crop.zoom
  const drawnWidth = width * scale
  const drawnHeight = height * scale
  return {
    x:
      (frame.width - drawnWidth) / 2 +
      (crop.x * Math.max(frame.width, Math.abs(drawnWidth - frame.width))) / 2,
    y:
      (frame.height - drawnHeight) / 2 +
      (crop.y * Math.max(frame.height, Math.abs(drawnHeight - frame.height))) / 2,
    width: drawnWidth,
    height: drawnHeight,
  }
}
