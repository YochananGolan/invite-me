import { eventRepository } from './event-repository'
import type { EventRow } from './event-row'
import { guestRepository } from '@/services/guests/guest-repository'
import type { GuestRow } from '@/services/guests/guest-row'
import { userSettingsRepository } from '@/services/settings/user-settings-repository'
import type { ApiResult } from '@/services/shared/repository-result'
import { ACTIVE_EVENT_EXISTS, getCurrentEvent } from './active-event-service'
import { ApiErrorKind } from '@/services/shared/repository-result'

export interface DashboardData {
  event: EventRow | null
  guests: GuestRow[]
  isMock: boolean
}

export async function loadDashboard(userId: string): Promise<ApiResult<DashboardData>> {
  const current = await getCurrentEvent()
  if (!current.ok) return current
  const event = current.data
  if (!event) return { ok: true, data: { event: null, guests: [], isMock: false } }
  const guests = await guestRepository.listGuestsForEvent(event.id)
  if (!guests.ok) return guests
  if (current.data) {
    const settings = await userSettingsRepository.getMySettings(userId)
    if (!settings.ok) return settings
    if (settings.data?.active_event_id !== event.id) {
      const saved = await userSettingsRepository.upsertMySettings({
        user_id: userId,
        active_event_id: event.id,
      })
      if (!saved.ok) return saved
    }
  }
  return {
    ok: true,
    data: { event, guests: guests.data, isMock: event.event_details?.local_mock_checkout === true },
  }
}

/** Delivery completes the wizard; it does not activate or resurrect an event. */
export async function finalizeSentEvent(event: EventRow): Promise<ApiResult<EventRow>> {
  const current = await getCurrentEvent()
  if (!current.ok) return current
  if (current.data && current.data.id !== event.id) {
    return {
      ok: false,
      error: {
        kind: ApiErrorKind.Contract,
        code: ACTIVE_EVENT_EXISTS,
        message: 'An active event already exists.',
      },
    }
  }
  return eventRepository.updateEvent(event.id, {
    event_details: { ...(event.event_details ?? {}), wizard_draft: false, progress_step: 5 },
  })
}
