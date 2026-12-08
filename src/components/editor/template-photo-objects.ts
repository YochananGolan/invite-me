import { FabricImage, type FabricObject } from 'fabric'
import {
  getInvitationTemplate,
  getTemplateDecoration,
  type InvitationTemplate,
} from '@/domain/invitation-templates'
import type { InvitationDocument } from '@/services/invitation-document/invitation-document-session'
import {
  DEFAULT_PHOTO_CROP,
  isPhotoCrop,
  type PhotoCrop,
  type TemplatePhoto,
} from '@/domain/invitation-photo'
import type { InvitationMedia } from '@/domain/invitation-media'

export interface TemplatePhotoSelection {
  frame: TemplatePhoto
  asset?: InvitationMedia
  crop: PhotoCrop
  artwork?: Pick<InvitationTemplate, 'background' | 'foreground' | 'width' | 'height'>
}

export const PHOTO_PROPERTIES = ['photoSlotId', 'photoCrop']

export function normalizeTemplateArtwork(
  objects: InvitationDocument['objects'],
  templateId: string,
): InvitationDocument['objects'] {
  const template = getInvitationTemplate(templateId)
  return objects.map((object) => {
    if (object.assetId) return object
    const frame = template.photos?.find((frame) => frame.id === object.photoSlotId)
    if (frame) return { ...object, src: frame.source }
    const decoration = template.decorations?.find(
      (decoration) => object.id === `template-decoration-${decoration.id}`,
    )
    if (decoration) return { ...object, src: decoration.source }
    if (String(object.id).startsWith('template-foreground-') && template.foreground)
      return { ...object, src: template.foreground }
    return object
  })
}

export function lockTemplateArtwork(object: FabricObject): void {
  if (String(object.get('id')).startsWith('template-decoration-')) {
    const decoration = getTemplateDecoration(
      String(object.get('id')).slice('template-decoration-'.length),
    )
    const isLocked = decoration?.isLocked ?? false
    object.set({
      selectable: !isLocked,
      evented: !isLocked,
      hasControls: !isLocked,
      hasBorders: !isLocked,
      lockMovementX: isLocked,
      lockMovementY: isLocked,
      lockScalingX: isLocked,
      lockScalingY: isLocked,
      lockRotation: isLocked,
      perPixelTargetFind: !decoration?.usesBoundingBox,
      hoverCursor: isLocked ? 'default' : 'move',
    })
  }
  if (object.get('photoSlotId')) {
    object.set({
      lockMovementX: false,
      lockMovementY: false,
      lockScalingX: true,
      lockScalingY: true,
      lockRotation: true,
      hasControls: false,
      hoverCursor: 'pointer',
      perPixelTargetFind: true,
    })
  }
  if (String(object.get('id')).startsWith('template-foreground-')) {
    object.set({ selectable: false, evented: false, hasControls: false, hasBorders: false })
  }
}

export async function createTemplateDecorations(
  template: InvitationTemplate,
): Promise<FabricImage[]> {
  return Promise.all(
    (template.decorations ?? []).map(async (decoration) => {
      const image = await FabricImage.fromURL(decoration.source, { crossOrigin: 'anonymous' })
      image.set({
        left: decoration.x,
        top: decoration.y,
        scaleX: decoration.width / image.width,
        scaleY: decoration.height / image.height,
      })
      image.set('id', `template-decoration-${decoration.id}`)
      lockTemplateArtwork(image)
      return image
    }),
  )
}

export function orderTemplateArtwork(
  objects: FabricImage[],
  template: InvitationTemplate,
): FabricImage[] {
  const order = new Map(
    template.decorations?.map((decoration) => [
      `template-decoration-${decoration.id}`,
      decoration.order,
    ]),
  )
  return objects.sort(
    (a, b) =>
      (order.get(String(a.get('id'))) ?? template.photoOrder ?? 0) -
      (order.get(String(b.get('id'))) ?? template.photoOrder ?? 0),
  )
}

export function reconcileTemplateDecoration(
  next: FabricImage,
  previous: FabricImage,
  savedRevision: number,
): FabricImage {
  const decoration = getTemplateDecoration(
    String(next.get('id')).slice('template-decoration-'.length),
  )
  const oldPosition = [
    ...(decoration?.previousPositions ?? []),
    ...(decoration?.previousPosition ? [decoration.previousPosition] : []),
  ].find((position) => savedRevision <= position.revision)
  if (!decoration || !oldPosition || savedRevision > oldPosition.revision) {
    next.dispose()
    return previous
  }
  // Correct the original layout error, preserving any movement/transform made by the user.
  const [a, b, c, d] = previous.calcOwnMatrix()
  const x = decoration.x - oldPosition.x
  const y = decoration.y - oldPosition.y
  next.set({
    left: previous.left + a * x + c * y,
    top: previous.top + b * x + d * y,
    originX: previous.originX,
    originY: previous.originY,
    scaleX: previous.scaleX,
    scaleY: previous.scaleY,
    angle: previous.angle,
    skewX: previous.skewX,
    skewY: previous.skewY,
    flipX: previous.flipX,
    flipY: previous.flipY,
    opacity: previous.opacity,
  })
  next.setCoords()
  return next
}

export async function createTemplateArtwork(template: InvitationTemplate): Promise<FabricImage[]> {
  const photos = await Promise.all(
    (template.photos ?? []).map(async (frame) => {
      const image = await FabricImage.fromURL(frame.source, { crossOrigin: 'anonymous' })
      image.set({
        left: frame.x,
        top: frame.y,
        scaleX: frame.width / image.width,
        scaleY: frame.height / image.height,
      })
      image.set('id', `template-photo-${frame.id}`)
      image.set('photoSlotId', frame.id)
      image.set('photoCrop', { ...DEFAULT_PHOTO_CROP })
      lockTemplateArtwork(image)
      return image
    }),
  )
  if (template.decorations) {
    const decorations = await createTemplateDecorations(template)
    return orderTemplateArtwork([...decorations, ...photos], template)
  }
  if (template.foreground) {
    const foreground = await FabricImage.fromURL(template.foreground, { crossOrigin: 'anonymous' })
    foreground.set({
      left: 0,
      top: 0,
      scaleX: template.width / foreground.width,
      scaleY: template.height / foreground.height,
    })
    foreground.set('id', `template-foreground-${template.id}`)
    lockTemplateArtwork(foreground)
    photos.push(foreground)
  }
  return photos
}

export function photoSelection(
  object: FabricObject,
  template: InvitationTemplate,
  assets: InvitationMedia[],
): TemplatePhotoSelection | null {
  const frame = template.photos?.find((frame) => frame.id === object.get('photoSlotId'))
  if (!frame) return null
  const crop: unknown = object.get('photoCrop')
  return {
    frame,
    ...(template.foreground
      ? {
          artwork: {
            background: template.legacyBackground ?? template.background,
            foreground: template.foreground,
            width: template.width,
            height: template.height,
          },
        }
      : {}),
    asset: assets.find((asset) => asset.id === object.get('assetId')),
    crop: isPhotoCrop(crop) ? crop : { ...DEFAULT_PHOTO_CROP },
  }
}
