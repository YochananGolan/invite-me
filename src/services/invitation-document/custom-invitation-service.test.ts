import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createEventDraft } from '@/domain/event-draft'
import { prepareCustomInvitation } from './custom-invitation-service'

const mocks = vi.hoisted(() => ({
  get: vi.fn(),
  library: vi.fn(),
  preview: vi.fn(),
  save: vi.fn(),
}))
vi.mock('./local-media-repository', () => ({ localMediaRepository: { get: mocks.get } }))
vi.mock('./invitation-media-service', () => ({
  readMediaLibrary: mocks.library,
  saveLocalInvitationPreview: mocks.preview,
}))
vi.mock('./invitation-document-session', () => ({ saveInvitationDocument: mocks.save }))
const id = '00000000-0000-4000-8000-000000000001'
const asset = { id, kind: 'background', mime: 'image/png', width: 200, height: 100 }
const close = vi.fn()
const fillRect = vi.fn()
const drawImage = vi.fn()

beforeEach(() => {
  vi.clearAllMocks()
  mocks.get.mockResolvedValue({ ...asset, blob: new Blob(['normalized pixels']) })
  mocks.library.mockReturnValue([asset])
  mocks.preview.mockResolvedValue('preview-id')
  mocks.save.mockReturnValue(true)
  vi.stubGlobal(
    'createImageBitmap',
    vi.fn(async () => ({ width: 200, height: 100, close })),
  )
  vi.stubGlobal('document', {
    createElement: () => ({ width: 0, height: 0, getContext: () => ({ fillRect, drawImage }) }),
  })
})
afterEach(() => vi.unstubAllGlobals())

describe('finished custom invitation', () => {
  it('prepares a ready-to-send image checkpoint without editor text or distortion', async () => {
    const draft = createEventDraft('חתונה', `custom:${id}`)
    draft.details.brideName = 'Test Bride'
    await prepareCustomInvitation(draft)
    expect(fillRect).toHaveBeenCalledWith(0, 0, 1064, 1479)
    expect(drawImage).toHaveBeenCalledWith(expect.anything(), 0, (1479 - 532) / 2, 1064, 532)
    expect(mocks.save).toHaveBeenCalledWith(
      expect.objectContaining({
        templateId: `custom:${id}`,
        objects: [],
        layerOrder: [],
        assets: [asset],
        previewId: 'preview-id',
      }),
    )
    expect(close).toHaveBeenCalledOnce()
  })

  it('rejects a missing local source before saving a checkpoint', async () => {
    mocks.get.mockResolvedValue(null)
    await expect(prepareCustomInvitation(createEventDraft('ברית', `custom:${id}`))).rejects.toThrow(
      'storage',
    )
    expect(mocks.save).not.toHaveBeenCalled()
  })

  it('rejects a catalog template and an unregistered custom source', async () => {
    await expect(prepareCustomInvitation(createEventDraft('חתונה', 'template-1'))).rejects.toThrow(
      'format',
    )
    mocks.library.mockReturnValue([])
    await expect(
      prepareCustomInvitation(createEventDraft('חתונה', `custom:${id}`)),
    ).rejects.toThrow('storage')
  })

  it('closes decoded pixels and reports a failed checkpoint', async () => {
    mocks.save.mockReturnValue(false)
    await expect(
      prepareCustomInvitation(createEventDraft('חתונה', `custom:${id}`)),
    ).rejects.toThrow('storage')
    expect(close).toHaveBeenCalledOnce()
  })
})
