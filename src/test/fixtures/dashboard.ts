import type { EventRow } from '@/services/events/event-row'

export function makeEvent(id: string, date: string, extra: Partial<EventRow> = {}): EventRow {
  return {
    id,
    user_id: 'test-owner',
    event_type: 'חתונה',
    event_details: { date, time: '18:30', progress_step: 5 },
    status: 'active',
    invitation_path: null,
    allowed_guests: 50,
    selected_plan: 'basic',
    created_at: null,
    messages_sent_count: 0,
    additional_packages: 0,
    reminder_sent_at: null,
    whatsapp_group_id: null,
    whatsapp_group_invite_link: null,
    whatsapp_group_name: null,
    ...extra,
  }
}
