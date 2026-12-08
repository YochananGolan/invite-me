export const MAX_INVITATION_IMAGES = 10
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024
export const MAX_IMAGE_EDGE = 8192
export const MAX_IMAGE_PIXELS = 24_000_000
export const IMAGE_ACCEPT = 'image/jpeg,image/png,image/webp'
export type MediaKind = 'image' | 'background'
export interface InvitationMedia {
  id: string
  kind: MediaKind
  mime: 'image/jpeg' | 'image/png' | 'image/webp'
  width: number
  height: number
  path?: string
  isInLibrary?: boolean
}
export type MediaValidationError = 'format' | 'size' | 'dimensions' | 'limit' | 'storage' | 'decode'
export class MediaError extends Error {
  constructor(public readonly code: MediaValidationError) {
    super(code)
  }
}
export function detectImageMime(bytes: Uint8Array): InvitationMedia['mime'] | null {
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'image/jpeg'
  if ([137, 80, 78, 71, 13, 10, 26, 10].every((n, i) => bytes[i] === n)) return 'image/png'
  if (
    String.fromCharCode(...bytes.slice(0, 4)) === 'RIFF' &&
    String.fromCharCode(...bytes.slice(8, 12)) === 'WEBP'
  )
    return 'image/webp'
  return null
}
export function validateImageDimensions(width: number, height: number): void {
  if (
    !Number.isInteger(width) ||
    !Number.isInteger(height) ||
    width < 32 ||
    height < 32 ||
    width > MAX_IMAGE_EDGE ||
    height > MAX_IMAGE_EDGE ||
    width * height > MAX_IMAGE_PIXELS
  )
    throw new MediaError('dimensions')
}
/** Read dimensions before decoding to reject highly compressed oversized images. */
export function readImageDimensions(
  bytes: Uint8Array,
  mime: InvitationMedia['mime'],
): { width: number; height: number } {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  try {
    if (mime === 'image/png') return { width: view.getUint32(16), height: view.getUint32(20) }
    if (mime === 'image/jpeg') {
      let offset = 2
      while (offset + 8 < bytes.length) {
        if (bytes[offset] !== 0xff) break
        const marker = bytes[offset + 1]
        if (marker === undefined || marker === 0xda || marker === 0xd9) break
        if (marker === 0xff) {
          offset++
          continue
        }
        const length = view.getUint16(offset + 2)
        if (length < 2) break
        if (
          [0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf].includes(
            marker,
          )
        )
          return { width: view.getUint16(offset + 7), height: view.getUint16(offset + 5) }
        offset += 2 + length
      }
    }
    if (mime === 'image/webp') {
      const kind = String.fromCharCode(...bytes.slice(12, 16))
      if (kind === 'VP8X') {
        if ((bytes[20] ?? 0) & 2) throw new MediaError('format')
        return {
          width: 1 + view.getUint8(24) + (view.getUint8(25) << 8) + (view.getUint8(26) << 16),
          height: 1 + view.getUint8(27) + (view.getUint8(28) << 8) + (view.getUint8(29) << 16),
        }
      }
      if (kind === 'VP8 ')
        return {
          width: view.getUint16(26, true) & 0x3fff,
          height: view.getUint16(28, true) & 0x3fff,
        }
      if (kind === 'VP8L') {
        const bits = view.getUint32(21, true)
        return { width: (bits & 0x3fff) + 1, height: ((bits >>> 14) & 0x3fff) + 1 }
      }
    }
  } catch (error) {
    if (error instanceof MediaError) throw error
  }
  throw new MediaError('decode')
}
export function isMediaReference(value: string): boolean {
  return /^asset:[0-9a-f-]{36}$/i.test(value)
}

export function isInvitationMedia(value: unknown): value is InvitationMedia {
  if (!value || typeof value !== 'object') return false
  const asset = value as Partial<InvitationMedia>
  return (
    typeof asset.id === 'string' &&
    isMediaReference(`asset:${asset.id}`) &&
    (asset.kind === 'image' || asset.kind === 'background') &&
    (asset.mime === 'image/jpeg' || asset.mime === 'image/png' || asset.mime === 'image/webp') &&
    Number.isInteger(asset.width) &&
    Number.isInteger(asset.height) &&
    typeof asset.width === 'number' &&
    typeof asset.height === 'number' &&
    asset.width >= 1 &&
    asset.height >= 1 &&
    asset.width <= MAX_IMAGE_EDGE &&
    asset.height <= MAX_IMAGE_EDGE &&
    (asset.path === undefined ||
      (typeof asset.path === 'string' &&
        /^[0-9a-f-]{36}\/[0-9a-f-]{36}\.(jpeg|png|webp)$/i.test(asset.path)))
  )
}
