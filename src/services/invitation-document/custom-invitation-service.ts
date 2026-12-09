import type { EventDraft } from '@/domain/event-draft'
import { MediaError } from '@/domain/invitation-media'
import { getInvitationTemplate } from '@/domain/invitation-templates'
import { localMediaRepository } from './local-media-repository'
import { readMediaLibrary, saveLocalInvitationPreview } from './invitation-media-service'
import { saveInvitationDocument, type InvitationDocument } from './invitation-document-session'

/** Explicitly accepts a finished invitation, without loading the editor engine. */
export async function prepareCustomInvitation(draft: EventDraft): Promise<void> {
  const template = getInvitationTemplate(draft.templateId)
  if (!draft.templateId.startsWith('custom:')) throw new MediaError('format')
  const asset = readMediaLibrary().find(
    (item) => item.kind === 'background' && `custom:${item.id}` === draft.templateId,
  )
  if (!asset) throw new MediaError('storage')
  const local = await localMediaRepository.get(asset.id)
  if (!local) throw new MediaError('storage')
  const bitmap = await createImageBitmap(local.blob)
  try {
    const canvas = document.createElement('canvas')
    canvas.width = template.width
    canvas.height = template.height
    const context = canvas.getContext('2d')
    if (!context) throw new MediaError('decode')
    context.fillStyle = '#ffffff'
    context.fillRect(0, 0, canvas.width, canvas.height)
    const scale = Math.min(canvas.width / bitmap.width, canvas.height / bitmap.height)
    const width = bitmap.width * scale
    const height = bitmap.height * scale
    context.drawImage(
      bitmap,
      (canvas.width - width) / 2,
      (canvas.height - height) / 2,
      width,
      height,
    )
    const invitationDocument: InvitationDocument = {
      schemaVersion: 1,
      templateId: draft.templateId,
      page: {
        width: template.width,
        height: template.height,
        background: { type: 'image', value: template.background },
      },
      objects: [],
      layerOrder: [],
      assets: [asset],
      previewId: await saveLocalInvitationPreview(canvas),
      editor: { locale: 'he-IL' },
    }
    if (!saveInvitationDocument(invitationDocument)) throw new MediaError('storage')
  } finally {
    bitmap.close()
  }
}
