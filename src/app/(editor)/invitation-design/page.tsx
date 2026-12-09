import { InvitationEditorPage } from '@/components/editor/invitation-editor-page'
import { SavedInvitationEditor } from '@/components/editor/saved-invitation-editor'
import { getServerAuthState } from '@/lib/routing/server-auth-state'
import { GUARD_REDIRECT_TARGET } from '@/lib/routing/public-paths'
import { redirect } from 'next/navigation'

export default async function InvitationDesignPage({
  searchParams,
}: {
  searchParams: Promise<{ eventId?: string | string[] }>
}): Promise<React.JSX.Element> {
  const { eventId } = await searchParams
  if (typeof eventId === 'string' && eventId) {
    if (!(await getServerAuthState()).isAuthenticated) redirect(GUARD_REDIRECT_TARGET)
    return <SavedInvitationEditor eventId={eventId} />
  }
  return <InvitationEditorPage />
}
