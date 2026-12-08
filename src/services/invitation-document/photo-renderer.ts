import { photoPlacement, type PhotoCrop, type TemplatePhoto } from '@/domain/invitation-photo'
import { MediaError } from '@/domain/invitation-media'

async function loadImage(source: string): Promise<HTMLImageElement> {
  const image = new Image()
  image.crossOrigin = 'anonymous'
  image.src = source
  await image.decode()
  return image
}

/** Bake only the presentation, retaining the original uploaded asset for future cropping. */
export async function renderTemplatePhoto(
  source: string,
  frame: TemplatePhoto,
  crop: PhotoCrop,
): Promise<HTMLCanvasElement> {
  const [image, mask] = await Promise.all([loadImage(source), loadImage(frame.source)])
  const canvas = document.createElement('canvas')
  canvas.width = frame.width
  canvas.height = frame.height
  const context = canvas.getContext('2d')
  if (!context) throw new MediaError('decode')
  const position = photoPlacement(image.naturalWidth, image.naturalHeight, frame, crop)
  context.drawImage(image, position.x, position.y, position.width, position.height)
  // Reuse the exact silhouette/alpha from the designer's photo, never its RGB pixels.
  context.globalCompositeOperation = 'destination-in'
  context.drawImage(mask, 0, 0, frame.width, frame.height)
  if (frame.feather > 0) {
    context.save()
    context.scale(frame.width / 2, frame.height / 2)
    const fade = context.createRadialGradient(1, 1, 1 - frame.feather, 1, 1, 1)
    fade.addColorStop(0, '#000000')
    fade.addColorStop(1, '#00000000')
    context.fillStyle = fade
    context.fillRect(0, 0, 2, 2)
    context.restore()
  }
  context.globalCompositeOperation = 'source-over'
  return canvas
}
