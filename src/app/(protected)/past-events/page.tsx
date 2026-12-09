import { PastEventsContent } from '@/components/events/past-events-page'

/**
 * Protected past-events page (אירועי עבר). A sidebar destination (Figma
 * 894-19496). Chrome comes from the (protected) AuthenticatedShell after the
 * guard passes; this renders only the centered localized title until the real
 * screen lands.
 */
export default function PastEventsPage(): React.JSX.Element {
  return <PastEventsContent />
}
