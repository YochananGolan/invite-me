import { planEventLifecycle } from '@/domain/dashboard'
import { eventRepository } from './event-repository'
import type { EventRow } from './event-row'
import { EventStatus } from '@/services/shared/contract-constants'
import type { ApiResult } from '@/services/shared/repository-result'

export const ACTIVE_EVENT_EXISTS = 'ACTIVE_EVENT_EXISTS'
export const ACTIVE_EVENT_NOTICE = 'active-event'
export const ACTIVE_EVENT_REDIRECT = `/dashboard?notice=${ACTIVE_EVENT_NOTICE}`

/** Idempotent legacy lifecycle reconciliation, restricted by the owner's existing RLS. */
export async function reconcileEvents(events: EventRow[]): Promise<ApiResult<EventRow | null>> {
  const plan = planEventLifecycle(events)
  for (const id of plan.archiveIds) {
    const saved = await eventRepository.updateEvent(id, {
      status: EventStatus.Archived,
      selected_plan: null,
      additional_packages: 0,
    })
    if (!saved.ok) return saved
  }
  for (const id of plan.demoteIds) {
    const saved = await eventRepository.updateEvent(id, { status: EventStatus.Draft })
    if (!saved.ok) return saved
  }
  if (plan.current && plan.current.status !== EventStatus.Active) {
    return eventRepository.updateEvent(plan.current.id, { status: EventStatus.Active })
  }
  return { ok: true, data: plan.current }
}

/** Use the same date-based legacy rule before creation and on the dashboard. */
export async function getCurrentEvent(): Promise<ApiResult<EventRow | null>> {
  const listed = await eventRepository.listMyEvents()
  return listed.ok ? reconcileEvents(listed.data) : listed
}

export async function hasActiveEvent(): Promise<ApiResult<boolean>> {
  const result = await getCurrentEvent()
  return result.ok ? { ok: true, data: result.data !== null } : result
}
