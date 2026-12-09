import { SavedInvitationPage } from '@/components/invitation/saved-invitation-page'

export default async function InvitationPage({
  searchParams,
}: {
  searchParams: Promise<{ eventId?: string | string[] }>
}): Promise<React.JSX.Element> {
  const { eventId } = await searchParams
  return <SavedInvitationPage eventId={typeof eventId === 'string' ? eventId : undefined} />
}
