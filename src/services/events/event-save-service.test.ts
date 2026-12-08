import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createEventDraft } from '@/domain/event-draft'
import type { EventRow } from './event-row'
import type { InvitationDocument } from '@/services/invitation-document/invitation-document-session'
import * as mediaService from '@/services/invitation-document/invitation-media-service'
import {
  advanceToPackages,
  getDraftResumePath,
  listSavedGuestEvents,
  saveCurrentEvent,
} from './event-save-service'

const mocks = vi.hoisted(() => ({
  get: vi.fn(),
  update: vi.fn(),
  list: vi.fn(),
  create: vi.fn(),
  draft: vi.fn(),
  document: vi.fn(),
  active: vi.fn(),
}))
vi.mock('./event-repository', () => ({
  eventRepository: {
    getActiveEventId: mocks.active,
    getEvent: mocks.get,
    updateEvent: mocks.update,
    listMyEvents: mocks.list,
    createEvent: mocks.create,
  },
}))
vi.mock('@/services/event-draft/event-draft-session', () => ({ readEventDraft: mocks.draft }))
vi.mock('@/services/invitation-document/invitation-document-session', () => ({
  readInvitationDocument: mocks.document,
  saveInvitationDocument: vi.fn(),
}))

function event(step = 3, status: EventRow['status'] = 'draft'): EventRow {
  return {
    id: 'event-1',
    user_id: 'owner-1',
    event_type: 'חתונה',
    status,
    event_details: { progress_step: step, invitation_document: { saved: true } },
    invitation_path: null,
    allowed_guests: null,
    selected_plan: null,
    created_at: null,
    messages_sent_count: 0,
    reminder_sent_at: null,
    additional_packages: 0,
    whatsapp_group_id: null,
    whatsapp_group_invite_link: null,
    whatsapp_group_name: null,
  }
}

beforeEach(() => {
  vi.clearAllMocks()
  mocks.active.mockResolvedValue({ ok: true, data: null })
  mocks.list.mockResolvedValue({ ok: true, data: [] })
})
afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('saved creation checkpoints', () => {
  it.each([true, false])(
    'persists custom source and preview before the draft event (upload succeeds: %s)',
    async (succeeds) => {
      const id = '00000000-0000-4000-8000-000000000001'
      const document: InvitationDocument = {
        schemaVersion: 1,
        templateId: `custom:${id}`,
        page: { width: 1064, height: 1479, background: { type: 'image', value: `asset:${id}` } },
        objects: [],
        layerOrder: [],
        assets: [{ id, kind: 'background', mime: 'image/png', width: 800, height: 1200 }],
        previewId: 'test-preview',
        editor: { locale: 'he-IL' },
      }
      const persisted = {
        ...document,
        assets: document.assets.map((asset) => ({ ...asset, path: `owner-1/${id}.png` })),
      }
      vi.stubGlobal('window', { sessionStorage: { getItem: () => null, setItem: vi.fn() } })
      mocks.draft.mockReturnValue(createEventDraft('חתונה', document.templateId))
      mocks.document.mockReturnValue(document)
      mocks.create.mockResolvedValue({ ok: true, data: event() })
      const sourceUpload = vi.spyOn(mediaService, 'persistInvitationMedia')
      if (succeeds) sourceUpload.mockResolvedValue(persisted)
      else sourceUpload.mockRejectedValue(new Error('Upload failed'))
      const previewUpload = vi
        .spyOn(mediaService, 'persistInvitationPreview')
        .mockResolvedValue('owner-1/test-preview.jpeg')
      const result = await saveCurrentEvent('owner-1')
      expect(sourceUpload).toHaveBeenCalledWith(document, 'owner-1')
      expect(result.ok).toBe(succeeds)
      if (succeeds) {
        expect(mocks.create.mock.calls[0]?.[0]?.event_details).not.toHaveProperty('tableCount')
        expect(previewUpload).toHaveBeenCalledWith(document, 'owner-1')
        expect(mocks.create).toHaveBeenCalledWith(
          expect.objectContaining({
            status: 'draft',
            invitation_path: 'owner-1/test-preview.jpeg',
            event_details: expect.objectContaining({
              invitation_document: persisted,
              progress_step: 3,
            }),
          }),
        )
      } else {
        expect(previewUpload).not.toHaveBeenCalled()
        expect(mocks.create).not.toHaveBeenCalled()
      }
    },
  )
  it('does not update a previous account draft after switching accounts', async () => {
    vi.stubGlobal('window', { sessionStorage: { getItem: () => 'event-1', removeItem: vi.fn() } })
    mocks.draft.mockReturnValue(createEventDraft('חתונה', 'template-1'))
    mocks.document.mockReturnValue({ page: { background: { value: '/test.png' } }, assets: [] })
    mocks.get.mockResolvedValue({ ok: true, data: event() })
    expect((await saveCurrentEvent('owner-2')).ok).toBe(false)
    expect(mocks.update).not.toHaveBeenCalled()
    expect(mocks.create).not.toHaveBeenCalled()
  })

  it('does not recreate an inaccessible draft under the new account', async () => {
    vi.stubGlobal('window', { sessionStorage: { getItem: () => 'event-1', removeItem: vi.fn() } })
    mocks.draft.mockReturnValue(createEventDraft('חתונה', 'template-1'))
    mocks.document.mockReturnValue({ page: { background: { value: '/test.png' } }, assets: [] })
    mocks.get.mockResolvedValue({ ok: true, data: null })
    expect((await saveCurrentEvent('owner-2')).ok).toBe(false)
    expect(mocks.create).not.toHaveBeenCalled()
  })
  it('lists unfinished guest and package stages after a new login', async () => {
    mocks.list.mockResolvedValue({
      ok: true,
      data: [event(3), event(4), event(5), event(3, 'active')],
    })
    const result = await listSavedGuestEvents()
    expect(result).toEqual({ ok: true, data: [event(3), event(4), event(3, 'active')] })
    expect(getDraftResumePath(event(4))).toBe('/create/packages?eventId=event-1')
  })

  it('preserves the invitation checkpoint when advancing to packages', async () => {
    mocks.get.mockResolvedValue({ ok: true, data: event() })
    mocks.update.mockResolvedValue({ ok: true, data: event(4) })
    expect((await advanceToPackages('event-1')).ok).toBe(true)
    expect(mocks.update).toHaveBeenCalledWith('event-1', {
      event_details: { progress_step: 4, invitation_document: { saved: true } },
    })
  })

  it.each([null, event(5, 'active')])(
    'does not advance a missing or completed event',
    async (data) => {
      mocks.get.mockResolvedValue({ ok: true, data })
      expect((await advanceToPackages('event-1')).ok).toBe(false)
      expect(mocks.update).not.toHaveBeenCalled()
    },
  )

  it('does not share an in-flight event save between two accounts', async () => {
    mocks.draft.mockReturnValue(createEventDraft('חתונה', 'template-1'))
    mocks.document.mockReturnValue({ page: { background: { value: '/test.png' } }, assets: [] })
    mocks.create.mockImplementation(async (input: { user_id: string }) => ({
      ok: true,
      data: { ...event(), user_id: input.user_id },
    }))
    const [first, second] = await Promise.all([
      saveCurrentEvent('owner-1'),
      saveCurrentEvent('owner-2'),
    ])
    expect(first.ok && first.data.user_id).toBe('owner-1')
    expect(second.ok && second.data.user_id).toBe('owner-2')
    expect(mocks.create).toHaveBeenCalledTimes(2)
  })
})
