import {
  detectImageMime,
  IMAGE_ACCEPT,
  isMediaReference,
  isInvitationMedia,
  MAX_IMAGE_BYTES,
  MAX_INVITATION_IMAGES,
  MediaError,
  readImageDimensions,
  validateImageDimensions,
  type InvitationMedia,
  type MediaKind,
} from '@/domain/invitation-media'
import { localMediaRepository } from './local-media-repository'
import { mediaRepository } from './media-repository'
import type { InvitationDocument } from './invitation-document-session'
import { getTemplatePhoto } from '@/domain/invitation-templates'
import { isPhotoCrop } from '@/domain/invitation-photo'
import { renderTemplatePhoto } from './photo-renderer'

const SESSION_KEY = 'meet-m:invitation-media'
const LOCAL_IDS_KEY = 'meet-m:invitation-media-local-ids'
function localIds(): string[] {
  try {
    const ids: unknown = JSON.parse(sessionStorage.getItem(LOCAL_IDS_KEY) ?? '[]')
    return Array.isArray(ids)
      ? ids.filter((id): id is string => typeof id === 'string' && isMediaReference(`asset:${id}`))
      : []
  } catch {
    return []
  }
}
function trackLocalId(id: string): void {
  try {
    sessionStorage.setItem(LOCAL_IDS_KEY, JSON.stringify([...new Set([...localIds(), id])]))
  } catch {
    throw new MediaError('storage')
  }
}
export function readMediaLibrary(): InvitationMedia[] {
  try {
    const value: unknown = JSON.parse(sessionStorage.getItem(SESSION_KEY) ?? '[]')
    return Array.isArray(value) ? value.filter(isInvitationMedia) : []
  } catch {
    return []
  }
}
function writeLibrary(assets: InvitationMedia[]): void {
  try {
    sessionStorage.setItem(SESSION_KEY, JSON.stringify(assets))
  } catch {
    throw new MediaError('storage')
  }
}
export function restoreMediaLibrary(assets: InvitationMedia[]): void {
  writeLibrary(assets.filter((asset) => asset.isInLibrary !== false))
}
export function removeLibraryImage(id: string): void {
  writeLibrary(readMediaLibrary().filter((asset) => asset.id !== id))
}
export function clearMediaLibrary(): void {
  try {
    const ids = [...new Set([...localIds(), ...readMediaLibrary().map((asset) => asset.id)])]
    sessionStorage.removeItem(SESSION_KEY)
    sessionStorage.removeItem(LOCAL_IDS_KEY)
    // Removed objects remain available for Undo until the user abandons this flow.
    void Promise.all(ids.map((id) => localMediaRepository.delete(id))).catch(() => {})
  } catch {
    /* Storage may be blocked. */
  }
}

export async function importInvitationImage(
  file: File,
  kind: MediaKind,
  isInLibrary = true,
): Promise<InvitationMedia> {
  const library = readMediaLibrary()
  if (
    isInLibrary &&
    kind === 'image' &&
    library.filter((a) => a.kind === 'image').length >= MAX_INVITATION_IMAGES
  )
    throw new MediaError('limit')
  if (!file.size || file.size > MAX_IMAGE_BYTES) throw new MediaError('size')
  const bytes = new Uint8Array(await file.arrayBuffer())
  const mime = detectImageMime(bytes)
  if (
    !mime ||
    !IMAGE_ACCEPT.split(',').includes(file.type) ||
    file.type !== mime ||
    !/\.(jpe?g|png|webp)$/i.test(file.name)
  )
    throw new MediaError('format')
  const dimensions = readImageDimensions(bytes, mime)
  validateImageDimensions(dimensions.width, dimensions.height)
  let bitmap: ImageBitmap
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' })
  } catch {
    throw new MediaError('decode')
  }
  let blob: Blob
  let width: number
  let height: number
  try {
    validateImageDimensions(bitmap.width, bitmap.height)
    const scale = Math.min(
      1,
      (kind === 'background' ? 2560 : 1600) / Math.max(bitmap.width, bitmap.height),
    )
    width = Math.round(bitmap.width * scale)
    height = Math.round(bitmap.height * scale)
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const context = canvas.getContext('2d')
    if (!context) throw new MediaError('decode')
    context.drawImage(bitmap, 0, 0, width, height)
    // Re-encoding strips metadata and ensures only browser-decoded pixels reach Fabric.
    blob = await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob(
        (result) => (result ? resolve(result) : reject(new MediaError('decode'))),
        mime,
        0.88,
      ),
    )
    if (blob.size > MAX_IMAGE_BYTES) throw new MediaError('size')
  } finally {
    bitmap.close()
  }
  const asset: InvitationMedia = {
    id: crypto.randomUUID(),
    kind,
    mime: blob.type as InvitationMedia['mime'],
    width,
    height,
    isInLibrary,
  }
  await localMediaRepository.put({ ...asset, blob })
  trackLocalId(asset.id)
  if (isInLibrary)
    writeLibrary([
      ...library.filter((a) => kind !== 'background' || a.kind !== 'background'),
      asset,
    ])
  return asset
}

export async function resolveMediaSource(
  source: string,
  assets = readMediaLibrary(),
): Promise<string> {
  if (!isMediaReference(source)) return source
  const id = source.slice(6)
  const asset = assets.find((a) => a.id === id)
  const local = await localMediaRepository.get(id).catch(() => null)
  if (local)
    return new Promise((resolve, reject) => {
      const reader = new FileReader()
      reader.onload = () =>
        typeof reader.result === 'string'
          ? resolve(reader.result)
          : reject(new MediaError('decode'))
      reader.onerror = () => reject(new MediaError('decode'))
      reader.readAsDataURL(local.blob)
    })
  if (!asset?.path) throw new MediaError('storage')
  return mediaRepository.resolve(asset.path)
}

export async function persistInvitationMedia(
  document: InvitationDocument,
  userId: string,
): Promise<InvitationDocument> {
  const assets: InvitationMedia[] = []
  for (const asset of document.assets) {
    if (asset.path?.startsWith(`${userId}/`)) {
      assets.push(asset)
      continue
    }
    const local = await localMediaRepository.get(asset.id)
    if (!local) throw new MediaError('storage')
    const path = await mediaRepository.upload(userId, asset, local.blob)
    assets.push({ ...asset, path })
  }
  restoreMediaLibrary(assets)
  return { ...document, assets }
}

export async function hydrateMediaObjects(
  document: Pick<InvitationDocument, 'objects' | 'assets'>,
): Promise<InvitationDocument['objects']> {
  return Promise.all(
    document.objects.map(async (object) => {
      if (typeof object.assetId !== 'string') return object
      let src = await resolveMediaSource(`asset:${object.assetId}`, document.assets)
      if (typeof object.photoSlotId === 'string') {
        const frame = getTemplatePhoto(object.photoSlotId)
        if (!frame || !isPhotoCrop(object.photoCrop)) throw new MediaError('decode')
        src = (await renderTemplatePhoto(src, frame, object.photoCrop)).toDataURL('image/png')
      }
      return { ...object, src }
    }),
  )
}

export async function saveLocalInvitationPreview(canvas: HTMLCanvasElement): Promise<string> {
  const blob = await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob(
      (result) => (result ? resolve(result) : reject(new MediaError('decode'))),
      'image/jpeg',
      0.92,
    ),
  )
  const id = crypto.randomUUID()
  await localMediaRepository.put({
    id,
    blob,
    kind: 'background',
    width: canvas.width,
    height: canvas.height,
    mime: 'image/jpeg',
  })
  trackLocalId(id)
  return id
}

export async function persistInvitationPreview(
  document: InvitationDocument,
  userId: string,
): Promise<string | null> {
  if (!document.previewId) return null
  const local = await localMediaRepository.get(document.previewId)
  if (!local) throw new MediaError('storage')
  return mediaRepository.uploadPreview(userId, document.previewId, local.blob)
}
