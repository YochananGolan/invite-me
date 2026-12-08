import type { EventStatus } from '@/services/shared/contract-constants'

/**
 * Raw `events` row — 1:1 with the live schema (docs/data-model.md §12 +
 * supabase/migrations/20260101000000_baseline.sql and its increments). This is
 * the exact DB row the DIRECT-browser events repository selects; it carries no
 * M2/M3 editor-contract fields (those live on `EventRecord` in
 * event-response.ts, which extends this row).
 *
 * Type notes grounded in the baseline:
 * - `user_id` is `text` (NOT uuid) and has no FK to auth.users — legacy stores
 *   normalized-email identities here (data-model.md §12 "user_id is text").
 * - `status` has NO CHECK constraint; it is typed `EventStatus | null` for the
 *   known lifecycle values, but the column itself is a free `text` default
 *   'active'.
 * - `table_number`-style free text and the numeric increment columns match
 *   their NOT NULL / nullable state from the migrations.
 */
export interface EventRow {
  readonly id: string
  readonly user_id: string
  readonly event_type: string | null
  // `event_details` is schemaless `jsonb` by design (data-model.md §12) — a
  // loose record is the honest type, not a modeled interface.
  readonly event_details: Record<string, unknown> | null
  readonly invitation_path: string | null
  readonly allowed_guests: number | null
  readonly selected_plan: string | null
  readonly status: EventStatus | null
  readonly created_at: string | null
  /** NOT NULL DEFAULT 0 (migration 20260222000000). */
  readonly messages_sent_count: number
  readonly reminder_sent_at: string | null
  /** NOT NULL DEFAULT 0 (migration 20260224121000). */
  readonly additional_packages: number
  readonly whatsapp_group_id: string | null
  readonly whatsapp_group_invite_link: string | null
  readonly whatsapp_group_name: string | null
}

/** Explicit column list used by the events repository SELECTs (no `select('*')`). */
export const EVENT_ROW_COLUMNS = [
  'id',
  'user_id',
  'event_type',
  'event_details',
  'invitation_path',
  'allowed_guests',
  'selected_plan',
  'status',
  'created_at',
  'messages_sent_count',
  'reminder_sent_at',
  'additional_packages',
  'whatsapp_group_id',
  'whatsapp_group_invite_link',
  'whatsapp_group_name',
] as const

/** Comma-joined column list for a PostgREST `select=` argument. */
export const EVENT_ROW_SELECT = EVENT_ROW_COLUMNS.join(',')

/**
 * Columns an owner may patch on their own event. Identity (`id`, `user_id`,
 * `created_at`) is intentionally excluded.
 */
export type EventUpdate = Partial<
  Pick<
    EventRow,
    | 'event_type'
    | 'event_details'
    | 'invitation_path'
    | 'allowed_guests'
    | 'selected_plan'
    | 'status'
    | 'messages_sent_count'
    | 'reminder_sent_at'
    | 'additional_packages'
    | 'whatsapp_group_id'
    | 'whatsapp_group_invite_link'
    | 'whatsapp_group_name'
  >
>
