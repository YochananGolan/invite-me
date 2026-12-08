import { getBrowserSupabaseClient } from '@/lib/supabase/browser'
import type { ApiResult } from '@/services/shared/repository-result'
import { supabaseFailure } from '@/services/shared/repository-result'
import { GUEST_ROW_SELECT } from './guest-row'
import type { GuestInsert, GuestRow, GuestUpdate } from './guest-row'

/**
 * Browser repository for guests of events owned by the signed-in user.
 *
 * Boundary notes:
 * - Uses the browser client (anon key + session). RLS enforces ownership via
 *   the baseline "guests owner *" policies, which gate every row by the parent
 *   EVENT's ownership. The `.eq('event_id', ...)` in `listGuestsForEvent` is a
 *   QUERY SCOPE ("which event's guests"), NOT an ownership check.
 * - This is the OWNER-side guest repository. It is separate from the PUBLIC
 *   RSVP path (`src/services/guests/guest-service.ts`), which is an HTTP
 *   adapter over the service-role `/api/guest-rsvp` route for unauthenticated
 *   guests — do not merge the two.
 * - SELECTs use an EXPLICIT column list matching `GuestRow` 1:1.
 */
export const guestRepository = {
  /** List guests for one event (RLS still gates by the event's owner). */
  async listGuestsForEvent(eventId: string): Promise<ApiResult<GuestRow[]>> {
    const supabase = getBrowserSupabaseClient()
    const { data, error } = await supabase
      .from('invited_guests')
      .select(GUEST_ROW_SELECT)
      .eq('event_id', eventId)

    if (error) return supabaseFailure<GuestRow[]>(error)
    return { ok: true, data: (data ?? []) as unknown as GuestRow[] }
  },

  /** Insert a new guest; RLS requires the parent event be owned by the user. */
  async createGuest(input: GuestInsert): Promise<ApiResult<GuestRow>> {
    const supabase = getBrowserSupabaseClient()
    const { data, error } = await supabase
      .from('invited_guests')
      .insert(input)
      .select(GUEST_ROW_SELECT)
      .single()

    if (error) return supabaseFailure<GuestRow>(error)
    return { ok: true, data: data as unknown as GuestRow }
  },

  /** Patch a guest by id (RLS gates by parent-event ownership). */
  async updateGuest(id: string, patch: GuestUpdate): Promise<ApiResult<GuestRow>> {
    const supabase = getBrowserSupabaseClient()
    const { data, error } = await supabase
      .from('invited_guests')
      .update(patch)
      .eq('id', id)
      .select(GUEST_ROW_SELECT)
      .single()

    if (error) return supabaseFailure<GuestRow>(error)
    return { ok: true, data: data as unknown as GuestRow }
  },

  /** Delete a guest by id (RLS gates by parent-event ownership). */
  async deleteGuest(id: string): Promise<ApiResult<null>> {
    const supabase = getBrowserSupabaseClient()
    // Require a returned row: an RLS-filtered/no-op DELETE must not look successful.
    const { error } = await supabase
      .from('invited_guests')
      .delete()
      .eq('id', id)
      .select('id')
      .single()

    if (error) return supabaseFailure<null>(error)
    return { ok: true, data: null }
  },
}
