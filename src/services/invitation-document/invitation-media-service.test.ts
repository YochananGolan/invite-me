import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  importInvitationImage,
  hydrateMediaObjects,
  persistInvitationMedia,
  readMediaLibrary,
  resolveMediaSource,
} from './invitation-media-service'
import type { InvitationDocument } from './invitation-document-session'

const mocks = vi.hoisted(() => ({
  put: vi.fn(),
  get: vi.fn(),
  upload: vi.fn(),
  resolve: vi.fn(),
  renderPhoto: vi.fn(),
}))
vi.mock('./photo-renderer', () => ({ renderTemplatePhoto: mocks.renderPhoto }))
vi.mock('./local-media-repository', () => ({
  localMediaRepository: { put: mocks.put, get: mocks.get },
}))
vi.mock('./media-repository', () => ({
  mediaRepository: { upload: mocks.upload, resolve: mocks.resolve },
}))

const id = '00000000-0000-4000-8000-000000000001'
const asset = { id, kind: 'image' as const, mime: 'image/png' as const, width: 100, height: 100 }
let storage: Map<string, string>
function png(width = 100, height = 100): File {
  const bytes = new Uint8Array(24)
  bytes.set([137, 80, 78, 71, 13, 10, 26, 10])
  const view = new DataView(bytes.buffer)
  view.setUint32(16, width)
  view.setUint32(20, height)
  return new File([bytes], 'test.png', { type: 'image/png' })
}
beforeEach(() => {
  vi.clearAllMocks()
  storage = new Map()
  vi.stubGlobal('sessionStorage', {
    getItem: (key: string) => storage.get(key) ?? null,
    setItem: (key: string, value: string) => storage.set(key, value),
  })
  vi.stubGlobal(
    'createImageBitmap',
    vi.fn(async () => ({ width: 100, height: 100, close: vi.fn() })),
  )
  vi.stubGlobal('document', {
    createElement: () => ({
      width: 0,
      height: 0,
      getContext: () => ({ drawImage: vi.fn() }),
      toBlob: (callback: (blob: Blob) => void) =>
        callback(new Blob(['pixels'], { type: 'image/png' })),
    }),
  })
  mocks.put.mockResolvedValue(undefined)
})
afterEach(() => vi.unstubAllGlobals())

describe('invitation media service', () => {
  it('rebuilds a saved photo from its private original and crop without retaining an expired URL', async () => {
    const crop = { zoom: 1.5, x: 0.2, y: -0.3 }
    const stored = { ...asset, path: `${id}/${id}.png`, isInLibrary: false }
    mocks.get.mockResolvedValue(null)
    mocks.resolve.mockResolvedValue('https://example.test/fresh-signed-image')
    mocks.renderPhoto.mockResolvedValue({ toDataURL: () => 'data:image/png;base64,masked' })
    const objects = await hydrateMediaObjects({
      assets: [stored],
      objects: [
        {
          id: 'photo',
          assetId: id,
          photoSlotId: 'wedding-couple',
          photoCrop: crop,
          src: 'https://example.test/expired-image',
        },
      ],
    })
    expect(mocks.renderPhoto).toHaveBeenCalledWith(
      'https://example.test/fresh-signed-image',
      expect.objectContaining({ id: 'wedding-couple', feather: 0.16 }),
      crop,
    )
    expect(objects[0]?.src).toBe('data:image/png;base64,masked')
    expect(objects[0]?.photoCrop).toEqual(crop)
  })
  it('keeps a replacement photo out of the general gallery while retaining its original pixels', async () => {
    const result = await importInvitationImage(png(), 'image', false)
    expect(result.isInLibrary).toBe(false)
    expect(readMediaLibrary()).toEqual([])
    expect(mocks.put).toHaveBeenCalledWith(
      expect.objectContaining({ id: result.id, blob: expect.any(Blob) }),
    )
    expect(mocks.upload).not.toHaveBeenCalled()
  })
  it('validates and re-encodes pixels locally before authentication without uploading', async () => {
    const result = await importInvitationImage(png(), 'image')
    expect(result.width).toBe(100)
    expect(mocks.put).toHaveBeenCalledOnce()
    expect(readMediaLibrary()).toHaveLength(1)
    expect(mocks.upload).not.toHaveBeenCalled()
  })
  it('rejects files over 5 MiB and disguised SVG files', async () => {
    await expect(
      importInvitationImage(
        new File([new Uint8Array(5 * 1024 * 1024 + 1)], 'large.png', { type: 'image/png' }),
        'image',
      ),
    ).rejects.toThrow('size')
    await expect(
      importInvitationImage(new File(['<svg>'], 'fake.png', { type: 'image/png' }), 'image'),
    ).rejects.toThrow('format')
    expect(mocks.put).not.toHaveBeenCalled()
  })
  it('checks dimensions before asking the browser to decode', async () => {
    await expect(importInvitationImage(png(9000, 100), 'image')).rejects.toThrow('dimensions')
    expect(createImageBitmap).not.toHaveBeenCalled()
  })
  it('rejects an eleventh library image', async () => {
    storage.set('meet-m:invitation-media', JSON.stringify(Array.from({ length: 10 }, () => asset)))
    await expect(importInvitationImage(png(), 'image')).rejects.toThrow('limit')
    expect(mocks.put).not.toHaveBeenCalled()
  })
  it('persists immutable owner paths without storing signed URLs in the document', async () => {
    mocks.get.mockResolvedValue({ ...asset, blob: new Blob(['pixels']) })
    mocks.upload.mockResolvedValue(`owner/${id}.png`)
    const document: InvitationDocument = {
      schemaVersion: 1,
      templateId: 'template-1',
      page: {
        width: 1064,
        height: 1479,
        background: { type: 'image', value: '/editor/invitation-background.png' },
      },
      assets: [asset],
      objects: [{ id: 'object', assetId: id, src: `asset:${id}` }],
      layerOrder: ['object'],
      editor: { locale: 'he-IL' },
    }
    const saved = await persistInvitationMedia(document, 'owner')
    expect(saved.assets[0]?.path).toBe(`owner/${id}.png`)
    expect(saved.objects[0]?.src).toBe(`asset:${id}`)
  })
  it('resolves a private file after losing the browser cache', async () => {
    mocks.get.mockResolvedValue(null)
    mocks.resolve.mockResolvedValue('https://storage.test/signed')
    expect(await resolveMediaSource(`asset:${id}`, [{ ...asset, path: `owner/${id}.png` }])).toBe(
      'https://storage.test/signed',
    )
  })
})
