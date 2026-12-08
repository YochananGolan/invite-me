import { beforeEach, describe, expect, it, vi } from 'vitest'
import { makeEvent } from '@/test/fixtures/dashboard'
import type { InvitationDocument } from './invitation-document-session'
import {
  loadSavedInvitation,
  prepareSavedInvitation,
  saveExistingInvitation,
} from './saved-invitation-service'

const mocks = vi.hoisted(() => ({
  load: vi.fn(),
  get: vi.fn(),
  update: vi.fn(),
  read: vi.fn(),
  save: vi.fn(),
  draft: vi.fn(),
  restore: vi.fn(),
  media: vi.fn(),
  preview: vi.fn(),
  url: vi.fn(),
}))
vi.mock('@/services/guests/guest-list-service', () => ({ loadGuestList: mocks.load }))
vi.mock('@/services/events/event-repository', () => ({
  eventRepository: { getEvent: mocks.get, updateEvent: mocks.update },
}))
vi.mock('@/services/event-draft/event-draft-session', () => ({ saveEventDraft: mocks.draft }))
vi.mock('./invitation-document-session', async (original) => ({
  ...(await original<typeof import('./invitation-document-session')>()),
  readInvitationDocument: mocks.read,
  saveInvitationDocument: mocks.save,
}))
vi.mock('./invitation-media-service', () => ({
  restoreMediaLibrary: mocks.restore,
  persistInvitationMedia: mocks.media,
  persistInvitationPreview: mocks.preview,
}))
vi.mock('./media-repository', () => ({ mediaRepository: { previewUrl: mocks.url } }))

const document: InvitationDocument = {
  schemaVersion: 1,
  templateId: 'template-1',
  page: {
    width: 1064,
    height: 1479,
    background: { type: 'image', value: '/editor/invitation-background.png' },
  },
  objects: [{ id: 'title', type: 'textbox', text: 'Test saved text' }],
  layerOrder: ['title'],
  assets: [],
  editor: { locale: 'he-IL' },
  previewId: 'new-preview',
}
const event = makeEvent('saved-event', '2099-01-01', {
  invitation_path: 'test-owner/server.jpeg',
  event_details: {
    brideName: 'Test Bride',
    groomName: 'Test Groom',
    invitation_document: document,
    progress_step: 5,
    custom_metadata: 'preserved',
  },
})
beforeEach(() => {
  vi.resetAllMocks()
  mocks.url.mockReturnValue('https://example.test/server.jpeg')
  mocks.save.mockReturnValue(true)
})
describe('saved invitation', () => {
  it('loads the backend preview and document without reading a stale local checkpoint', async () => {
    mocks.load.mockResolvedValue({ ok: true, data: { event } })
    const result = await loadSavedInvitation('test-owner', event.id)
    expect(result).toEqual({
      ok: true,
      data: { event, document, previewUrl: 'https://example.test/server.jpeg' },
    })
    expect(mocks.url).toHaveBeenCalledWith(event.invitation_path)
    expect(mocks.read).not.toHaveBeenCalled()
    expect(prepareSavedInvitation({ event, document, previewUrl: null })).toBe(true)
    expect(mocks.save).toHaveBeenCalledWith(document)
    expect(mocks.draft).toHaveBeenCalledWith(
      expect.objectContaining({ templateId: document.templateId }),
    )
  })
  it('does not invent an editable template for a legacy preview or an inaccessible event', async () => {
    mocks.load.mockResolvedValue({ ok: true, data: { event: { ...event, event_details: {} } } })
    const result = await loadSavedInvitation('test-owner')
    expect(result.ok && result.data.document).toBeNull()
    expect(prepareSavedInvitation({ event, document: null, previewUrl: null })).toBe(false)
    mocks.load.mockResolvedValue({
      ok: true,
      data: { event: { ...event, user_id: 'another-owner' } },
    })
    expect((await loadSavedInvitation('test-owner', event.id)).ok).toBe(false)
  })
  it('updates only the same invitation and preview while preserving live event metadata', async () => {
    mocks.read.mockReturnValue(document)
    mocks.get.mockResolvedValue({ ok: true, data: event })
    mocks.media.mockResolvedValue(document)
    mocks.preview.mockResolvedValue('test-owner/new.jpeg')
    mocks.update.mockResolvedValue({ ok: true, data: event })
    expect((await saveExistingInvitation('test-owner', event.id)).ok).toBe(true)
    expect(mocks.update).toHaveBeenCalledWith(event.id, {
      invitation_path: 'test-owner/new.jpeg',
      event_details: {
        ...event.event_details,
        templateId: document.templateId,
        template_src: document.page.background.value,
        invitation_document: document,
      },
    })
  })
  it('does not upload or update an event belonging to another owner', async () => {
    mocks.read.mockReturnValue(document)
    mocks.get.mockResolvedValue({ ok: true, data: { ...event, user_id: 'another-owner' } })
    expect((await saveExistingInvitation('test-owner', event.id)).ok).toBe(false)
    expect(mocks.media).not.toHaveBeenCalled()
    expect(mocks.update).not.toHaveBeenCalled()
  })
  it('preserves the previous backend invitation when preview persistence fails', async () => {
    mocks.read.mockReturnValue(document)
    mocks.get.mockResolvedValue({ ok: true, data: event })
    mocks.media.mockResolvedValue(document)
    mocks.preview.mockRejectedValue(new Error('Test storage failure'))
    expect((await saveExistingInvitation('test-owner', event.id)).ok).toBe(false)
    expect(mocks.update).not.toHaveBeenCalled()
  })
})

describe('uploaded invitation edit restriction', () => {
  it.each(['document', 'event'])(
    'blocks editor preparation and saving for custom markers in %s',
    async (marker) => {
      const customDocument = {
        ...document,
        templateId: marker === 'document' ? 'custom:test' : document.templateId,
      }
      const customEvent = {
        ...event,
        event_details: {
          ...event.event_details,
          templateId: marker === 'event' ? 'custom:test' : document.templateId,
        },
      }
      expect(
        prepareSavedInvitation({ event: customEvent, document: customDocument, previewUrl: null }),
      ).toBe(false)
      expect(mocks.save).not.toHaveBeenCalled()
      mocks.read.mockReturnValue(customDocument)
      mocks.get.mockResolvedValue({ ok: true, data: customEvent })
      expect((await saveExistingInvitation('test-owner', event.id)).ok).toBe(false)
      expect(mocks.media).not.toHaveBeenCalled()
      expect(mocks.update).not.toHaveBeenCalled()
    },
  )
})
