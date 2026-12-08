import type { InvitationChannel, RsvpStatus } from '@/services/shared/contract-constants'

/**
 * Raw `invited_guests` row — 1:1 with the live schema (docs/data-model.md §12 +
 * supabase/migrations/20260101000000_baseline.sql and the increment
 * 20260613103000 that added the `invitation_channel` CHECK). This is the exact
 * DB row the DIRECT-browser guests repository reads/writes.
 *
 * This is DISTINCT from `GuestRsvpRecord` in guest-rsvp-response.ts: that type
 * models the PUBLIC `/api/guest-rsvp` HTTP endpoint response (service-role, for
 * unauthenticated guests). `GuestRow` is the owner-side DB row.
 *
 * Type notes grounded in the baseline:
 * - `user_id` is `text` (nullable, no FK) like `events.user_id`.
 * - `status` has NO CHECK; typed `RsvpStatus | null` for the known buckets,
 *   default 'pending'.
 * - the ONLY CHECK is `invitation_channel IN ('whatsapp','sms')` (nullable).
 * - `table_number` is `text` (legacy sorts it with parseFloat + localeCompare).
 * - there is NO `special_meals`, `hall_name`, or `hall_address` column.
 */
export interface GuestRow {
  readonly id: string
  readonly event_id: string
  readonly user_id: string | null
  readonly first_name: string | null
  readonly last_name: string | null
  readonly phone: string | null
  readonly email: string | null
  readonly total_guests: number | null
  readonly adults: number | null
  readonly children: number | null
  readonly veg_adults: number | null
  readonly veg_children: number | null
  readonly vegan_adults: number | null
  readonly vegan_children: number | null
  readonly glatt_adults: number | null
  readonly glatt_children: number | null
  readonly celiac_adults: number | null
  readonly celiac_children: number | null
  readonly allergy_adults: number | null
  readonly allergy_children: number | null
  readonly allergy_note: string | null
  readonly notes?: string | null
  readonly table_number: string | null
  readonly status: RsvpStatus | null
  readonly created_at: string | null
  readonly updated_at: string | null
  readonly invitation_channel: InvitationChannel | null
}

/** Explicit column list used by the guests repository SELECTs (no `select('*')`). */
export const GUEST_ROW_COLUMNS = [
  'id',
  'event_id',
  'user_id',
  'first_name',
  'last_name',
  'phone',
  'email',
  'total_guests',
  'adults',
  'children',
  'veg_adults',
  'veg_children',
  'vegan_adults',
  'vegan_children',
  'glatt_adults',
  'glatt_children',
  'celiac_adults',
  'celiac_children',
  'allergy_adults',
  'allergy_children',
  'allergy_note',
  'notes',
  'table_number',
  'status',
  'created_at',
  'updated_at',
  'invitation_channel',
] as const

/** Comma-joined column list for a PostgREST `select=` argument. */
export const GUEST_ROW_SELECT = GUEST_ROW_COLUMNS.join(',')

/**
 * Shape accepted when creating a guest. `event_id` is required (which event the
 * guest belongs to); everything else is optional and defaults server-side.
 * Identity/audit columns (`id`, `created_at`, `updated_at`) are server-managed.
 */
export type GuestInsert = { readonly event_id: string } & Partial<
  Omit<GuestRow, 'id' | 'event_id' | 'created_at' | 'updated_at'>
>

/** Columns an owner may patch on an existing guest row. */
export type GuestUpdate = Partial<Omit<GuestRow, 'id' | 'event_id' | 'created_at' | 'updated_at'>>
