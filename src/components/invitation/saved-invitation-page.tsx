'use client'

import { PageLoader } from '@/components/base/page-loader'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { Button } from '@/components/base/button'
import { ROUTES } from '@/components/shell/nav-items'
import { he } from '@/i18n/he'
import { useAuth } from '@/services/auth/use-auth'
import { AuthStatus } from '@/services/auth/auth-state'
import {
  loadSavedInvitation,
  type SavedInvitation,
} from '@/services/invitation-document/saved-invitation-service'
import './saved-invitation.css'

const t = he.savedInvitation

export function SavedInvitationContent({
  invitation,
}: {
  invitation: SavedInvitation
}): React.JSX.Element {
  const [hasImageError, setHasImageError] = useState(false)
  if (!invitation.event) return <p className="py-16 text-center">{he.dashboard.noEvent}</p>
  const canEdit = Boolean(
    invitation.document &&
    !invitation.document.templateId.startsWith('custom:') &&
    !String(invitation.event.event_details?.templateId ?? '').startsWith('custom:'),
  )
  return (
    <section
      className="saved-invitation flex h-full min-h-0 flex-1 flex-col"
      dir="rtl"
      aria-label={t.previewAlt}
    >
      <div className="saved-invitation-picture flex min-h-0 flex-1 items-center justify-center overflow-auto px-[15px]">
        {invitation.previewUrl && !hasImageError ? (
          <img
            src={invitation.previewUrl}
            alt={t.previewAlt}
            onError={() => setHasImageError(true)}
            className="saved-invitation-image object-contain shadow-sm"
          />
        ) : (
          <p role="status" className="px-4 text-center">
            {t.missingPreview}
          </p>
        )}
      </div>
      <footer className="saved-invitation-footer flex shrink-0 justify-center px-[15px] md:border-t md:border-neutral-300">
        {canEdit ? (
          <Link
            href={`${ROUTES.invitationDesign}?eventId=${encodeURIComponent(invitation.event.id)}`}
            className="flex h-10 w-full max-w-[608px] cursor-pointer items-center justify-center rounded-[25px] bg-primary text-[16px] font-bold text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary md:h-[42px] md:text-[18px]"
          >
            {t.edit}
          </Link>
        ) : (
          <Button
            disabled
            title={t.noDocument}
            className="h-10 w-full max-w-[608px] font-bold md:h-[42px]"
          >
            {t.edit}
          </Button>
        )}
      </footer>
    </section>
  )
}

export function SavedInvitationPage({ eventId }: { eventId?: string }): React.JSX.Element {
  const auth = useAuth()
  const userId = auth.status === AuthStatus.SignedIn ? auth.user?.id : undefined
  const [state, setState] = useState<{ invitation: SavedInvitation | null; hasError: boolean }>({
    invitation: null,
    hasError: false,
  })
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    if (!userId) return
    let active = true
    setState({ invitation: null, hasError: false })
    void loadSavedInvitation(userId, eventId)
      .then((result) => {
        if (active)
          setState(
            result.ok
              ? { invitation: result.data, hasError: false }
              : { invitation: null, hasError: true },
          )
      })
      .catch(() => {
        if (active) setState({ invitation: null, hasError: true })
      })
    return () => {
      active = false
    }
  }, [userId, eventId, attempt])
  if (state.hasError)
    return (
      <div role="alert" className="py-16 text-center">
        <p>{t.loadError}</p>
        <Button onClick={() => setAttempt((value) => value + 1)}>{he.guestCreation.retry}</Button>
      </div>
    )
  if (!state.invitation) return <PageLoader />
  return (
    <SavedInvitationContent
      key={`${userId}:${state.invitation.event?.id}:${state.invitation.previewUrl}`}
      invitation={state.invitation}
    />
  )
}
