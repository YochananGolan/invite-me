import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fetchGuestRsvpData } from './fetchGuestRsvp'

const mocks = vi.hoisted(() => ({
  client: vi.fn(),
  select: vi.fn(),
  eq: vi.fn(),
  single: vi.fn(),
  url: vi.fn(),
}))
vi.mock('./supabase/server', () => ({ createServiceRoleClient: mocks.client }))
beforeEach(() => {
  vi.resetAllMocks()
  const query = { select: mocks.select, eq: mocks.eq, single: mocks.single }
  mocks.select.mockReturnValue(query)
  mocks.eq.mockReturnValue(query)
  mocks.client.mockReturnValue({
    from: () => query,
    storage: { from: () => ({ getPublicUrl: mocks.url }) },
  })
})
describe('public RSVP projection', () => {
  it('excludes editor, payment, provider, and owner state while resolving a saved preview', async () => {
    mocks.single
      .mockResolvedValueOnce({
        data: {
          id: 'guest',
          event_id: 'event',
          table_number: '2',
          allergy_details: [
            { id: 'a', note: 'Test nuts', adults: 1, children: 0 },
            { id: 'b', note: 'Test milk', adults: 0, children: 1 },
          ],
        },
        error: null,
      })
      .mockResolvedValueOnce({
        data: {
          invitation_path: 'test/preview.jpeg',
          event_details: {
            hallName: 'Test Hall',
            date: '2099-01-01',
            invitation_document: { secret: 'editor' },
            selected_plan: 'private',
            local_mock_checkout: true,
            whatsapp_group: { id: 'private' },
            invitation_text_lines: ['Test invitation'],
          },
        },
        error: null,
      })
    mocks.url.mockReturnValue({ data: { publicUrl: 'https://storage.test/preview.jpeg' } })
    const result = await fetchGuestRsvpData('event', 'guest')
    expect(result.eventDetails).toEqual({
      hallName: 'Test Hall',
      date: '2099-01-01',
      invitation_text_lines: ['Test invitation'],
    })
    expect(result.invitationUrl).toMatch(/^https:\/\/storage.test\/preview.jpeg/)
    expect(mocks.select.mock.calls[0]?.[0]).not.toContain('*')
    expect(mocks.select.mock.calls[0]?.[0]).not.toContain('user_id')
    expect(mocks.select.mock.calls[0]?.[0]).toContain('allergy_details')
    expect(result.guest.allergy_details).toEqual([
      { id: 'a', note: 'Test nuts', adults: 1, children: 0 },
      { id: 'b', note: 'Test milk', adults: 0, children: 1 },
    ])
  })
})
