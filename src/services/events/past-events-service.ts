import { eventRepository } from './event-repository'
import { isEventRecordActive } from '@/domain/dashboard'
import type { EventRow } from './event-row'
import type { ApiResult } from '@/services/shared/repository-result'

export async function listPastEvents(): Promise<ApiResult<EventRow[]>> {
  const result = await eventRepository.listMyEvents()
  if (!result.ok) return result
  return {
    ok: true,
    data: result.data.filter((event) => event.status !== 'active' || !isEventRecordActive(event)),
  }
}
