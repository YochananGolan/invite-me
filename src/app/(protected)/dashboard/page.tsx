import { DashboardPage } from '@/components/dashboard/dashboard-page'
import { ACTIVE_EVENT_NOTICE } from '@/services/events/active-event-service'

/** The server layout supplies the auth guard; the dashboard loads owned event data. */
export default async function DashboardRoute({
  searchParams,
}: {
  searchParams: Promise<{ notice?: string }>
}) {
  const params = await searchParams
  return <DashboardPage showActiveEventNotice={params.notice === ACTIVE_EVENT_NOTICE} />
}
