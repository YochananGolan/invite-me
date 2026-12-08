import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({ text: vi.fn(), image: vi.fn(), publicUrl: vi.fn() }))
vi.mock('./whatsappClient', () => ({
  MAX_WHATSAPP_IMAGE_CAPTION_LENGTH: 1024,
  sendWhatsAppTextMessage: mocks.text,
  sendWhatsAppImageMessage: mocks.image,
  getWhatsAppProvider: () => 'greenapi',
  normalizePhoneNumber: (phone: string) => phone,
}))
import {
  buildGuestMessage,
  buildInvitationCaption,
  sendGuestWhatsAppInvitation,
} from './sendEventWhatsAppInvites'

const event = { id: 'test-event', event_type: 'חתונה', invitation_path: 'test-owner/preview.jpeg' }
const guest = { id: 'test-guest', phone: '0500000001', first_name: 'Test' }
const eventDetails = {
  brideName: 'Test bride',
  groomName: 'Test groom',
  date: '2099-01-01',
  time: '01:15',
  chuppahTime: '02:30',
}
const storage = { storage: { from: vi.fn(() => ({ getPublicUrl: mocks.publicUrl })) } }

beforeEach(() => {
  vi.clearAllMocks()
  vi.stubEnv('NEXT_PUBLIC_INVITATION_BASE_URL', 'https://invites.example.test')
  mocks.publicUrl.mockReturnValue({
    data: { publicUrl: 'https://storage.example.test/preview.jpeg' },
  })
  mocks.image.mockResolvedValue({
    ok: true,
    providerMessageId: 'image-test',
    deliveryState: 'queued',
  })
  mocks.text.mockResolvedValue({ ok: true, providerMessageId: 'text-test' })
})
afterEach(() => vi.unstubAllEnvs())

describe('shared WhatsApp invitation', () => {
  it('sends the saved rendered image with the existing invitation text and RSVP link', async () => {
    const result = await sendGuestWhatsAppInvitation(storage, { guest, event, eventDetails })
    expect(result.ok).toBe(true)
    expect(mocks.image).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        to: guest.phone,
        imageUrl: 'https://storage.example.test/preview.jpeg',
        fileName: 'invitation.jpeg',
        body: buildGuestMessage({
          guest,
          eventType: event.event_type,
          eventDetails,
          eventId: event.id,
          includeSchedule: false,
        }),
      }),
    )
    expect(mocks.text).not.toHaveBeenCalled()
    expect(storage.storage.from).toHaveBeenCalledWith('invites')
  })
  it('preserves one attempt and redaction for dashboard resends', async () => {
    await sendGuestWhatsAppInvitation(storage, {
      guest,
      event,
      eventDetails,
      singleAttempt: true,
      redactLogs: true,
    })
    expect(mocks.image).toHaveBeenCalledWith(
      expect.objectContaining({ singleAttempt: true, redactLogs: true }),
    )
  })
  it.each(['חתונה', 'מסיבת אירוסין', 'אירוע עסקי'])(
    'omits generated date/time from the WhatsApp caption for %s',
    async (eventType) => {
      await sendGuestWhatsAppInvitation(storage, {
        guest,
        event: { ...event, event_type: eventType },
        eventDetails,
      })
      const body = mocks.image.mock.calls[0]?.[0].body as string
      expect(body).not.toContain('2099')
      expect(body).not.toContain('01:15')
      expect(body).not.toContain('02:30')
      expect(body).not.toContain('תאריך האירוע:')
      expect(body).not.toContain('שעה:')
      expect(body).toContain('היי Test!')
      expect(body).toContain('https://invites.example.test/test-event/test-guest')
    },
  )
  it('keeps date/time in the shared text builder used by SMS', () => {
    const body = buildGuestMessage({
      guest,
      eventType: event.event_type,
      eventDetails,
      eventId: event.id,
    })
    expect(body).toContain('2099')
    expect(body).toContain('01:15')
    expect(body).toContain('02:30')
    expect(eventDetails.time).toBe('01:15')
  })
  it('retains organizer-authored invitation text in the WhatsApp caption', async () => {
    await sendGuestWhatsAppInvitation(storage, {
      guest,
      event,
      eventDetails: { ...eventDetails, custom_invitation_text: 'Test custom invitation' },
    })
    expect(mocks.image).toHaveBeenCalledWith(
      expect.objectContaining({ body: expect.stringContaining('Test custom invitation') }),
    )
  })
  it('uses text only when no saved invitation exists', async () => {
    await sendGuestWhatsAppInvitation(storage, {
      guest,
      event: { ...event, invitation_path: null },
      eventDetails,
    })
    expect(mocks.text).toHaveBeenCalledOnce()
    const body = mocks.text.mock.calls[0]?.[0].body as string
    expect(body).not.toContain('2099')
    expect(body).not.toContain('01:15')
    expect(mocks.image).not.toHaveBeenCalled()
  })
  it('returns an invalid saved URL as a known failure without sending text', async () => {
    const result = await sendGuestWhatsAppInvitation(storage, {
      guest,
      event,
      eventDetails,
      imageUrl: 'invalid-relative-url',
    })
    expect(result).toMatchObject({ ok: false, status: 'invalid_image' })
    expect(mocks.text).not.toHaveBeenCalled()
    expect(mocks.image).not.toHaveBeenCalled()
  })
  it('does not send a second text message after image failure or an uncertain response', async () => {
    mocks.image.mockResolvedValue({ ok: false, status: 'timeout' })
    expect(
      await sendGuestWhatsAppInvitation(storage, { guest, event, eventDetails }),
    ).toMatchObject({ ok: false, status: 'timeout' })
    expect(mocks.text).not.toHaveBeenCalled()
  })
  it('keeps captions within 1024 characters without truncating the RSVP link', () => {
    const link = 'https://invites.example.test/test-event/test-guest'
    const caption = buildInvitationCaption('Test '.repeat(500), link)
    expect(caption.length).toBeLessThanOrEqual(1024)
    expect(caption).toContain(link)
    expect(buildInvitationCaption('Short caption', link)).toBe('Short caption')
  })
  it('supports externally saved image URLs without a storage lookup', async () => {
    await sendGuestWhatsAppInvitation(storage, {
      guest,
      event: { ...event, invitation_path: 'https://images.example.test/custom.png' },
      eventDetails,
    })
    expect(mocks.publicUrl).not.toHaveBeenCalled()
    expect(mocks.image).toHaveBeenCalledWith(
      expect.objectContaining({
        imageUrl: 'https://images.example.test/custom.png',
        fileName: 'invitation.png',
      }),
    )
  })
})
