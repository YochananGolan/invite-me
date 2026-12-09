import type { GuestRow } from '@/services/guests/guest-row'

export function makeGuest(id: string, extra: Partial<GuestRow> = {}): GuestRow {
  return {
    id,
    event_id: 'event-test',
    user_id: 'test-owner',
    first_name: 'Test',
    last_name: id,
    phone: '0500000000',
    email: null,
    total_guests: 0,
    adults: 0,
    children: 0,
    veg_adults: 0,
    veg_children: 0,
    vegan_adults: 0,
    vegan_children: 0,
    glatt_adults: 0,
    glatt_children: 0,
    celiac_adults: 0,
    celiac_children: 0,
    allergy_adults: 0,
    allergy_children: 0,
    allergy_note: null,
    table_number: '1',
    status: 'pending',
    created_at: null,
    updated_at: null,
    invitation_channel: null,
    ...extra,
  }
}
