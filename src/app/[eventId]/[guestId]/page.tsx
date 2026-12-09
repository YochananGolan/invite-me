import type { Metadata } from 'next'
import { GuestRsvpPage } from '@/components/guests/guest-rsvp-page'

export const metadata: Metadata = { robots: { index: false, follow: false } }

/** Public guest links never import the organizer shell or editor engine. */
export default async function GuestPage({
  params,
}: {
  params: Promise<{ eventId: string; guestId: string }>
}): Promise<React.JSX.Element> {
  const { eventId, guestId } = await params
  return <GuestRsvpPage key={`${eventId}:${guestId}`} eventId={eventId} guestId={guestId} />
}
