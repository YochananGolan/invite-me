import { loadDashboard, type DashboardData } from '@/services/events/dashboard-service'
import { eventRepository } from '@/services/events/event-repository'
import { guestRepository } from './guest-repository'
import type { ApiResult } from '@/services/shared/repository-result'

/** Honor explicit event links; otherwise use the dashboard's current-event authority. */
export async function loadGuestList(
  userId: string,
  eventId?: string,
): Promise<ApiResult<DashboardData>> {
  if (!eventId) return loadDashboard(userId)
  const event = await eventRepository.getEvent(eventId)
  if (!event.ok) return event
  if (!event.data) return { ok: true, data: { event: null, guests: [], isMock: false } }
  const guests = await guestRepository.listGuestsForEvent(eventId)
  if (!guests.ok) return guests
  return { ok: true, data: { event: event.data, guests: guests.data, isMock: false } }
}
