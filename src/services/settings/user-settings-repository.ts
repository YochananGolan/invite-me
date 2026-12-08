import { getBrowserSupabaseClient } from '@/lib/supabase/browser'
import type { ApiResult } from '@/services/shared/repository-result'
import { supabaseFailure } from '@/services/shared/repository-result'
import { USER_SETTINGS_ROW_SELECT } from './user-settings-row'
import type { UserSettingsRow, UserSettingsUpsert } from './user-settings-row'

/**
 * Browser repository for the signed-in user's settings.
 *
 * Boundary notes:
 * - Uses the browser client (anon key + session). RLS enforces that a user may
 *   only read/write their OWN settings row (baseline "user_settings owner *"
 *   policies). The `.eq('user_id', userId)` here is the PRIMARY-KEY lookup, not
 *   an ownership guard.
 * - `upsertMySettings` mirrors the legacy upsert pattern (on-conflict on the
 *   `user_id` PK), so a first write inserts and later writes update.
 * - SELECT uses an EXPLICIT column list matching `UserSettingsRow` 1:1.
 */
export const userSettingsRepository = {
  /** Fetch the user's settings row, or `null` if it does not exist yet. */
  async getMySettings(userId: string): Promise<ApiResult<UserSettingsRow | null>> {
    const supabase = getBrowserSupabaseClient()
    const { data, error } = await supabase
      .from('user_settings')
      .select(USER_SETTINGS_ROW_SELECT)
      .eq('user_id', userId)
      .maybeSingle()

    if (error) return supabaseFailure<UserSettingsRow | null>(error)
    return { ok: true, data: (data as unknown as UserSettingsRow | null) ?? null }
  },

  /** Insert-or-update the user's settings row keyed on the `user_id` PK. */
  async upsertMySettings(row: UserSettingsUpsert): Promise<ApiResult<UserSettingsRow>> {
    const supabase = getBrowserSupabaseClient()
    const { data, error } = await supabase
      .from('user_settings')
      .upsert(row, { onConflict: 'user_id' })
      .select(USER_SETTINGS_ROW_SELECT)
      .single()

    if (error) return supabaseFailure<UserSettingsRow>(error)
    return { ok: true, data: data as unknown as UserSettingsRow }
  },
}
