'use client'

import { useRouter } from 'next/navigation'

import { useAuth } from '@/services/auth/use-auth'
import { GUARD_REDIRECT_TARGET } from '@/lib/routing/public-paths'
import { clearEventDraft } from '@/services/event-draft/event-draft-session'
import { clearInvitationDocument } from '@/services/invitation-document/invitation-document-session'
import { clearCreatedEventId } from '@/services/events/event-save-service'
import { clearMediaLibrary } from '@/services/invitation-document/invitation-media-service'

/**
 * useLogout — the ONE shared sign-out authority for the authenticated shell.
 *
 * Both the desktop top bar and the mobile top bar call this so logout runs the
 * exact same path (DRY; no second sign-out route). It wraps the single auth
 * store `signOut()` and then NAVIGATES: `signOut()` clears the Supabase session
 * and flips the store to signedOut, but the `(protected)` guard is server-side
 * and only re-runs on a navigation. Without the redirect the user stays on the
 * current protected page and the control looks like it "did nothing".
 */
export function useLogout(): () => Promise<void> {
  const auth = useAuth()
  const router = useRouter()

  return async function logout(): Promise<void> {
    const result = await auth.signOut()
    if (result.ok) {
      clearEventDraft()
      clearInvitationDocument()
      clearCreatedEventId()
      clearMediaLibrary()
      router.replace(GUARD_REDIRECT_TARGET)
      router.refresh()
    }
  }
}
