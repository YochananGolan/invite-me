import catalog from './invitation-template-catalog.json'
import finalCatalog from './final-invitation-template-catalog.json'
import archivedTemplates from './archived-invitation-templates.json'
import editableArtworkCatalog from './editable-template-artwork.json'
import weddingPhoto from './wedding-photo-template.json'
import type { TemplatePhoto } from './invitation-photo'

export interface TemplateText {
  id: string
  content: string
  x: number
  y: number
  width: number
  height: number
  matrix: number[][]
  align: string
  lineHeight: { unit: string; value?: number }
  letterSpacing: { unit: string; value?: number }
  opacity: number
  stroke?: string
  strokeWidth?: number
  noWrap?: boolean
  useInkBounds?: boolean
  segments: Array<{
    start: number
    end: number
    font: { family: string; style: string }
    size: number
    fills: Array<{ type: string; color?: { r: number; g: number; b: number }; opacity?: number }>
    decoration: string
  }>
}

export interface TemplateDecoration {
  id: string
  name: string
  source: string
  x: number
  y: number
  width: number
  height: number
  order: number
  isLocked?: boolean
  usesBoundingBox?: boolean
  previousPosition?: { x: number; y: number; revision: number }
  previousPositions?: Array<{ x: number; y: number; revision: number }>
}

interface TemplateArtwork {
  background: string
  backgroundCropBottom?: number
  decorations: TemplateDecoration[]
  photoOrder?: number
  artworkRevision?: number
}

const editableArtwork: Readonly<Record<string, TemplateArtwork>> = editableArtworkCatalog

const templateDecorations = new Map<string, TemplateDecoration>(
  Object.values(editableArtwork).flatMap((template) =>
    template.decorations.map((decoration) => [decoration.id, decoration] as const),
  ),
)

export function getTemplateDecoration(id: string): TemplateDecoration | undefined {
  return templateDecorations.get(id)
}

export interface InvitationTemplate {
  id: string
  background: string
  preview: string
  legacyBackground?: string
  cropInset: number
  backgroundCropBottom?: number
  width: number
  height: number
  texts?: TemplateText[]
  photos?: TemplatePhoto[]
  foreground?: string
  decorations?: TemplateDecoration[]
  photoOrder?: number
  artworkRevision?: number
}

const LEGACY_PAGE = { width: 1064, height: 1479 }
export const DEFAULT_INVITATION_TEMPLATE_ID = 'figma-final-1618-5452-v1'

function withEditableArtwork(template: InvitationTemplate): InvitationTemplate {
  const artwork = editableArtwork[template.id]
  return artwork ? { ...template, ...artwork, legacyBackground: template.background } : template
}

/** Public, immutable artwork; private user uploads use a different bucket. */
function catalogUrl(path: string): string {
  const origin = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, '')
  if (!origin) throw new Error('NEXT_PUBLIC_SUPABASE_URL is required for the template catalog')
  return `${origin}/storage/v1/object/public/invitation-templates/${path}`
}

export function listInvitationTemplates(eventType: string): InvitationTemplate[] {
  return finalCatalog
    .filter((template) => template.eventType === eventType)
    .map(withEditableArtwork)
}

const floralTemplate: Omit<InvitationTemplate, 'id'> = {
  ...LEGACY_PAGE,
  background: '/editor/invitation-background.png',
  preview: '/editor/invitation-preview.png',
  cropInset: 18,
}

const modernTemplate: Omit<InvitationTemplate, 'id'> = {
  ...LEGACY_PAGE,
  background: '/editor/invitation-modern-background.svg',
  preview: '/editor/invitation-modern-preview.svg',
  cropInset: 0,
}

export function getInvitationTemplate(id: string): InvitationTemplate {
  const finalTemplate = finalCatalog.find((template) => template.id === id)
  if (finalTemplate) return withEditableArtwork(finalTemplate)
  const archivedTemplate = archivedTemplates.find((template) => template.id === id)
  if (archivedTemplate) return withEditableArtwork(archivedTemplate)
  if (id === weddingPhoto.id) return { ...weddingPhoto, cropInset: 0 }
  if (/^custom:[0-9a-f-]{36}$/i.test(id))
    return { id, background: `asset:${id.slice(7)}`, preview: '', cropInset: 0, ...LEGACY_PAGE }
  const template = catalog.find((item) => item.id === id)
  if (template)
    return {
      id,
      background: catalogUrl(template.backgroundPath),
      preview: catalogUrl(template.previewPath),
      cropInset: 0,
      width: template.width,
      height: template.height,
      texts: template.texts,
    }
  // Numbered IDs were persisted before the designer supplied the catalog.
  return { id, ...(id === 'template-2' ? modernTemplate : floralTemplate) }
}

export function getTemplatePhoto(id: string): TemplatePhoto | undefined {
  return (
    finalCatalog.flatMap((template) => template.photos ?? []).find((photo) => photo.id === id) ??
    weddingPhoto.photos.find((photo) => photo.id === id)
  )
}
