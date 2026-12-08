import { getInvitationTemplate } from '@/domain/invitation-templates'
import { isPhotoCrop } from '@/domain/invitation-photo'
import {
  isInvitationMedia,
  MAX_INVITATION_IMAGES,
  type InvitationMedia,
} from '@/domain/invitation-media'

const DOCUMENT_KEY = 'meet-m:invitation-document'

export interface InvitationDocument {
  schemaVersion: 1
  templateId: string
  page: {
    width: number
    height: number
    background: {
      type: 'image'
      value: string
      overlay?: { color: string; opacity: number }
    }
  }
  objects: Array<{ id: string; [key: string]: unknown }>
  layerOrder: string[]
  assets: InvitationMedia[]
  previewId?: string
  editor: { locale: 'he-IL'; artworkRevision?: number; textAlignmentRevision?: 1 }
}

function getStorage(): Storage | null {
  if (typeof window === 'undefined') return null
  try {
    return window.sessionStorage
  } catch {
    return null
  }
}

export function parseInvitationDocument(
  value: unknown,
  templateId?: string,
): InvitationDocument | null {
  try {
    if (!value || typeof value !== 'object') return null
    const document = value as Partial<InvitationDocument>
    if (document.schemaVersion !== 1 || typeof document.templateId !== 'string') return null
    if (templateId && document.templateId !== templateId) return null
    if (!Array.isArray(document.objects) || !Array.isArray(document.layerOrder)) return null
    if (!Array.isArray(document.assets)) return null
    if (
      !document.assets.every(isInvitationMedia) ||
      document.assets.length > MAX_INVITATION_IMAGES * 2 + 1
    )
      return null
    if (new Set(document.assets.map((asset) => asset.id)).size !== document.assets.length)
      return null
    if (document.objects.filter((object) => object.assetId).length > MAX_INVITATION_IMAGES)
      return null
    if (
      document.objects.some(
        (object) =>
          object.assetId && !document.assets?.some((asset) => asset.id === object.assetId),
      )
    )
      return null
    if (
      document.templateId.startsWith('custom:') &&
      !document.assets.some(
        (asset) => asset.kind === 'background' && `custom:${asset.id}` === document.templateId,
      )
    )
      return null
    if (!document.objects.every((object) => object && typeof object.id === 'string')) return null
    const template = getInvitationTemplate(document.templateId)
    if (
      document.objects.some(
        (object) =>
          object.photoSlotId &&
          (!template.photos?.some((frame) => frame.id === object.photoSlotId) ||
            !isPhotoCrop(object.photoCrop)),
      )
    )
      return null
    if (
      document.page?.width !== template.width ||
      document.page.height !== template.height ||
      (document.page.background?.value !== template.background &&
        (!template.legacyBackground ||
          document.page.background?.value !== template.legacyBackground))
    )
      return null
    const overlay = document.page.background.overlay
    if (
      overlay &&
      (!/^#[0-9a-f]{6}$/i.test(overlay.color) ||
        typeof overlay.opacity !== 'number' ||
        overlay.opacity < 0 ||
        overlay.opacity > 1)
    )
      return null
    return document as InvitationDocument
  } catch {
    return null
  }
}

/** Decode either the backend jsonb document or this tab's explicit checkpoint identically. */
export function readInvitationDocument(templateId?: string): InvitationDocument | null {
  try {
    const raw = getStorage()?.getItem(DOCUMENT_KEY)
    return raw ? parseInvitationDocument(JSON.parse(raw), templateId) : null
  } catch {
    return null
  }
}

/** Only called by the explicit Save action. */
export function saveInvitationDocument(document: InvitationDocument): boolean {
  try {
    const storage = getStorage()
    if (!storage) return false
    storage.setItem(DOCUMENT_KEY, JSON.stringify(document))
    return true
  } catch {
    return false
  }
}

/** Discards the saved editor document when the event is abandoned. */
export function clearInvitationDocument(): void {
  try {
    getStorage()?.removeItem(DOCUMENT_KEY)
  } catch {
    /* storage unavailable */
  }
}
