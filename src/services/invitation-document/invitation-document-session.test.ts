// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { getInvitationTemplate } from '@/domain/invitation-templates'
import {
  readInvitationDocument,
  saveInvitationDocument,
  type InvitationDocument,
} from './invitation-document-session'

const document: InvitationDocument = {
  schemaVersion: 1,
  templateId: 'template-1',
  page: {
    width: 1064,
    height: 1479,
    background: { type: 'image', value: '/editor/invitation-background.png' },
  },
  objects: [{ id: 'title', type: 'textbox', text: 'שלום' }],
  layerOrder: ['title'],
  assets: [],
  editor: { locale: 'he-IL' },
}

describe('invitation document checkpoint', () => {
  it('restores photo assets and crop settings and rejects unknown slots or invalid crops', () => {
    const template = getInvitationTemplate('figma-1510-30-v1')
    const asset = {
      id: '00000000-0000-4000-8000-000000000001',
      kind: 'image' as const,
      mime: 'image/png' as const,
      width: 600,
      height: 800,
      isInLibrary: false,
    }
    const photo = {
      id: 'template-photo-wedding-couple',
      type: 'Image',
      assetId: asset.id,
      src: `asset:${asset.id}`,
      photoSlotId: 'wedding-couple',
      photoCrop: { zoom: 1.5, x: 0.2, y: -0.3 },
    }
    const saved: InvitationDocument = {
      ...document,
      templateId: template.id,
      page: {
        width: template.width,
        height: template.height,
        background: { type: 'image', value: template.background },
      },
      objects: [photo],
      layerOrder: [photo.id],
      assets: [asset],
    }
    expect(saveInvitationDocument(saved)).toBe(true)
    expect(readInvitationDocument()).toEqual(saved)
    saveInvitationDocument({ ...saved, objects: [{ ...photo, photoSlotId: 'unknown' }] })
    expect(readInvitationDocument()).toBeNull()
    saveInvitationDocument({
      ...saved,
      objects: [{ ...photo, photoCrop: { zoom: 8, x: 0, y: 0 } }],
    })
    expect(readInvitationDocument()).toBeNull()
  })
  beforeEach(() => sessionStorage.clear())

  it('restores the catalog aspect ratio and rejects a distorted saved page', () => {
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'https://example.supabase.co')
    const template = getInvitationTemplate('figma-1225-9646-v1')
    const imported: InvitationDocument = {
      ...document,
      templateId: template.id,
      page: {
        width: template.width,
        height: template.height,
        background: { type: 'image', value: template.background },
      },
    }
    expect(saveInvitationDocument(imported)).toBe(true)
    expect(readInvitationDocument()).toEqual(imported)
    saveInvitationDocument({ ...imported, page: { ...imported.page, width: 1064 } })
    expect(readInvitationDocument()).toBeNull()
    vi.unstubAllEnvs()
  })

  it('restores an editable document for its selected template', () => {
    expect(saveInvitationDocument(document)).toBe(true)
    expect(readInvitationDocument('template-1')).toEqual(document)
    expect(readInvitationDocument('template-2')).toBeNull()
  })

  it('recovers the last saved template and validates its background tint', () => {
    const tinted: InvitationDocument = {
      ...document,
      templateId: 'template-2',
      page: {
        ...document.page,
        background: {
          type: 'image',
          value: '/editor/invitation-modern-background.svg',
          overlay: { color: '#2622A5', opacity: 0.35 },
        },
      },
    }
    expect(saveInvitationDocument(tinted)).toBe(true)
    expect(readInvitationDocument()).toEqual(tinted)
    sessionStorage.setItem(
      'meet-m:invitation-document',
      JSON.stringify({
        ...tinted,
        page: {
          ...tinted.page,
          background: { ...tinted.page.background, overlay: { color: 'invalid', opacity: 2 } },
        },
      }),
    )
    expect(readInvitationDocument()).toBeNull()
  })

  it('does not open a document from an unsupported schema version', () => {
    sessionStorage.setItem(
      'meet-m:invitation-document',
      JSON.stringify({ ...document, schemaVersion: 2 }),
    )
    expect(readInvitationDocument('template-1')).toBeNull()
  })

  it('restores a custom invitation using stable media references', () => {
    const id = '00000000-0000-4000-8000-000000000001'
    const custom: InvitationDocument = {
      ...document,
      templateId: `custom:${id}`,
      page: { ...document.page, background: { type: 'image', value: `asset:${id}` } },
      assets: [{ id, kind: 'background', mime: 'image/png', width: 600, height: 800 }],
    }
    expect(saveInvitationDocument(custom)).toBe(true)
    expect(readInvitationDocument()).toEqual(custom)
    sessionStorage.setItem('meet-m:invitation-document', JSON.stringify({ ...custom, assets: [] }))
    expect(readInvitationDocument()).toBeNull()
  })

  it('rejects more than ten placed images or missing source references', () => {
    const id = '00000000-0000-4000-8000-000000000001'
    const asset = { id, kind: 'image', mime: 'image/png', width: 600, height: 800 }
    sessionStorage.setItem(
      'meet-m:invitation-document',
      JSON.stringify({
        ...document,
        assets: [asset],
        objects: Array.from({ length: 11 }, (_, i) => ({
          id: `image-${i}`,
          assetId: id,
          src: `asset:${id}`,
        })),
      }),
    )
    expect(readInvitationDocument()).toBeNull()
    sessionStorage.setItem(
      'meet-m:invitation-document',
      JSON.stringify({ ...document, objects: [{ id: 'image', assetId: id }] }),
    )
    expect(readInvitationDocument()).toBeNull()
  })
})
