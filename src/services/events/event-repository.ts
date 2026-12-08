import { getBrowserSupabaseClient } from '@/lib/supabase/browser'
import type { ApiResult } from '@/services/shared/repository-result'
import { supabaseFailure } from '@/services/shared/repository-result'
import { EVENT_ROW_SELECT } from './event-row'
import type { EventRow, EventUpdate } from './event-row'
import { EventStatus } from '@/services/shared/contract-constants'

/**
 * Browser repository for events owned by the signed-in user.
 *
 * Boundary notes:
 * - Uses the browser client (anon key + the current session). RLS enforces
 *   ownership via the baseline "events owner select/update" policies
 *   (`user_id = auth.uid()::text`) — these methods do NOT add a client-side
 *   `.eq('user_id', ...)` filter, because client filters are not an ownership
 *   guard and would duplicate (and could silently weaken) the RLS contract.
 * - SELECTs use an EXPLICIT column list (no `select('*')`) that matches
 *   `EventRow` 1:1.
 * - Components/stores call this repository; they never touch Supabase directly.
 */
export const eventRepository = {
  async getActiveEventId(): Promise<ApiResult<string | null>> {
    const { data, error } = await getBrowserSupabaseClient()
      .from('events')
      .select('id')
      .eq('status', EventStatus.Active)
      .maybeSingle()
    if (error) return supabaseFailure<string | null>(error)
    return { ok: true, data: data?.id ?? null }
  },
  /** Create an owned event. The RLS insert policy verifies user_id. */
  async createEvent(input: {
    user_id: string
    event_type: string
    event_details: Record<string, unknown>
    status: typeof EventStatus.Draft | typeof EventStatus.Active
    invitation_path?: string
  }): Promise<ApiResult<EventRow>> {
    const supabase = getBrowserSupabaseClient()
    const { data, error } = await supabase
      .from('events')
      .insert(input)
      .select(EVENT_ROW_SELECT)
      .single()

    if (error) return supabaseFailure<EventRow>(error)
    return { ok: true, data: data as unknown as EventRow }
  },
  /** List the signed-in owner's events, newest first (RLS scopes to the owner). */
  async listMyEvents(): Promise<ApiResult<EventRow[]>> {
    const supabase = getBrowserSupabaseClient()
    const { data, error } = await supabase
      .from('events')
      .select(EVENT_ROW_SELECT)
      .order('created_at', { ascending: false })

    if (error) return supabaseFailure<EventRow[]>(error)
    // PostgREST returns the typed rows; the explicit select matches EventRow.
    return { ok: true, data: (data ?? []) as unknown as EventRow[] }
  },

  /** Fetch one event by id, or `null` when no (visible) row matches. */
  async getEvent(id: string): Promise<ApiResult<EventRow | null>> {
    const supabase = getBrowserSupabaseClient()
    const { data, error } = await supabase
      .from('events')
      .select(EVENT_ROW_SELECT)
      .eq('id', id)
      .maybeSingle()

    if (error) return supabaseFailure<EventRow | null>(error)
    return { ok: true, data: (data as unknown as EventRow | null) ?? null }
  },

  /** Patch the owner's event; RLS blocks updates to events the user does not own. */
  async updateEvent(id: string, patch: EventUpdate): Promise<ApiResult<EventRow>> {
    const supabase = getBrowserSupabaseClient()
    const { data, error } = await supabase
      .from('events')
      .update(patch)
      .eq('id', id)
      .select(EVENT_ROW_SELECT)
      .single()

    if (error) return supabaseFailure<EventRow>(error)
    return { ok: true, data: data as unknown as EventRow }
  },
}
