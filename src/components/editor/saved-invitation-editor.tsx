'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { Button } from '@/components/base/button'
import { ROUTES } from '@/components/shell/nav-items'
import { he } from '@/i18n/he'
import { useAuth } from '@/services/auth/use-auth'
import { AuthStatus } from '@/services/auth/auth-state'
import {
  loadSavedInvitation,
  prepareSavedInvitation,
} from '@/services/invitation-document/saved-invitation-service'
import { InvitationEditorPage } from './invitation-editor-page'

export function SavedInvitationEditor({ eventId }: { eventId: string }): React.JSX.Element {
  const auth = useAuth()
  const userId = auth.status === AuthStatus.SignedIn ? auth.user?.id : undefined
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading')
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    if (!userId) return
    let active = true
    setState('loading')
    void loadSavedInvitation(userId, eventId)
      .then((result) => {
        if (!active) return
        setState(result.ok && prepareSavedInvitation(result.data) ? 'ready' : 'error')
      })
      .catch(() => {
        if (active) setState('error')
      })
    return () => {
      active = false
    }
  }, [userId, eventId, attempt])
  if (state === 'ready')
    return <InvitationEditorPage key={`${userId}:${eventId}`} savedEventId={eventId} />
  return (
    <div
      className="flex min-h-dvh flex-col items-center justify-center gap-5 bg-neutral-200 px-4 text-center"
      dir="rtl"
    >
      {state === 'loading' ? (
        <p role="status">{he.guestCreation.loading}</p>
      ) : (
        <>
          <p role="alert">{he.savedInvitation.noDocument}</p>
          <Button onClick={() => setAttempt((value) => value + 1)}>{he.guestCreation.retry}</Button>
          <Link href={ROUTES.invitation} className="text-primary underline">
            {he.savedInvitation.back}
          </Link>
        </>
      )}
    </div>
  )
}
