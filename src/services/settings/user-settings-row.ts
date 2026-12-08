/**
 * Raw `user_settings` row — 1:1 with the live schema (docs/data-model.md §12 +
 * supabase/migrations/20260101000000_baseline.sql and the increment
 * 20260618120000 that added `event_wizard_started`). This is the exact DB row
 * the DIRECT-browser settings repository reads/upserts.
 *
 * Type notes grounded in the baseline:
 * - `user_id` is the `text` PRIMARY KEY (no FK) — same identity model as
 *   `events.user_id`.
 * - `addon_balance` is `integer NOT NULL DEFAULT 0`.
 * - `active_event_id` is a nullable `uuid` (no FK).
 * - `event_wizard_started` is `boolean NOT NULL DEFAULT false`.
 */
export interface UserSettingsRow {
  readonly user_id: string
  readonly plan_code: string | null
  /** NOT NULL DEFAULT 0. */
  readonly addon_balance: number
  readonly active_event_id: string | null
  readonly created_at: string | null
  readonly updated_at: string | null
  /** NOT NULL DEFAULT false (migration 20260618120000). */
  readonly event_wizard_started: boolean
}

/** Explicit column list used by the settings repository SELECTs (no `select('*')`). */
export const USER_SETTINGS_ROW_COLUMNS = [
  'user_id',
  'plan_code',
  'addon_balance',
  'active_event_id',
  'created_at',
  'updated_at',
  'event_wizard_started',
] as const

/** Comma-joined column list for a PostgREST `select=` argument. */
export const USER_SETTINGS_ROW_SELECT = USER_SETTINGS_ROW_COLUMNS.join(',')

/**
 * Shape accepted when upserting settings. `user_id` is the conflict key and is
 * required; the remaining columns are optional (defaults apply on insert).
 * Audit columns (`created_at`, `updated_at`) are server-managed.
 */
export type UserSettingsUpsert = { readonly user_id: string } & Partial<
  Omit<UserSettingsRow, 'user_id' | 'created_at' | 'updated_at'>
>
