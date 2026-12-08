import { GuestListPage } from '@/components/guests/guest-list-page'
import { isGuestFilter } from '@/domain/guest-list'

/** The protected shell guards access; owner-scoped services load the selected event. */
export default async function GuestsPage({
  searchParams,
}: {
  searchParams: Promise<{ eventId?: string | string[]; filter?: string | string[] }>
}): Promise<React.JSX.Element> {
  const { eventId, filter } = await searchParams
  return (
    <GuestListPage
      requestedEventId={typeof eventId === 'string' ? eventId : undefined}
      initialFilter={isGuestFilter(filter) ? filter : null}
    />
  )
}
