'use client'

import { PageLoader } from '@/components/base/page-loader'

import { useEffect, useMemo, useRef, useState } from 'react'
import { Button } from '@/components/base/button'
import { EventDetailsFields } from '@/components/create/event-details-dialog'
import { GuestAddDrawer } from '@/components/guests/guest-add-drawer'
import { useGuestAddition } from '@/components/guests/use-guest-addition'
import { useShellPage } from '@/components/shell/shell-page-context'
import type { EventDraft } from '@/domain/event-draft'
import { getEventDetailsErrors } from '@/domain/event-details-validation'
import { useToast } from '@/hooks/use-toast'
import { he } from '@/i18n/he'
import { AuthStatus } from '@/services/auth/auth-state'
import { useAuth } from '@/services/auth/use-auth'
import type { DashboardData } from '@/services/events/dashboard-service'
import { eventDetailsDraft, saveEventDetails } from '@/services/events/event-details-service'
import { loadGuestList } from '@/services/guests/guest-list-service'
import './event-details.css'

const t = he.savedEventDetails

export function EventDetailsContent({
  data,
  userId,
}: {
  data: DashboardData
  userId: string
}): React.JSX.Element {
  const [original, setOriginal] = useState(() =>
    data.event ? eventDetailsDraft(data.event) : null,
  )
  const [draft, setDraft] = useState<EventDraft | null>(original)
  const [hasSubmitted, setHasSubmitted] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const busy = useRef(false)
  const addition = useGuestAddition(data.event?.id ?? null, () => {})
  const toast = useToast()
  const errors = draft ? getEventDetailsErrors(draft) : {}
  const title = draft
    ? `${he.eventDetails.dialogLabel} - ${draft.eventType}`
    : he.pages.eventDetails
  const mobileTitleControl = useMemo(
    () => (
      <h1 className="whitespace-nowrap text-center text-[16px] font-medium text-danger">{title}</h1>
    ),
    [title],
  )
  useShellPage({
    title: he.pages.eventDetails,
    mobileTitleControl,
    isDashboard: true,
    onAddGuest: data.event ? addition.setMethod : undefined,
    remainingSends: data.event
      ? Math.max(0, (data.event.allowed_guests ?? 0) - data.event.messages_sent_count)
      : 0,
  })
  const save = async (): Promise<void> => {
    if (busy.current || !draft || !data.event) return
    setHasSubmitted(true)
    if (Object.keys(errors).length) return
    busy.current = true
    setIsSaving(true)
    try {
      const result = await saveEventDetails(userId, data.event.id, draft)
      if (!result.ok) {
        toast.error(result.error.message === 'TABLES_OCCUPIED' ? t.occupiedTables : t.saveError)
        return
      }
      const saved = eventDetailsDraft(result.data)
      setOriginal(saved)
      setDraft(saved)
      setHasSubmitted(false)
      toast.success(t.saved)
    } catch {
      toast.error(t.saveError)
    } finally {
      busy.current = false
      setIsSaving(false)
    }
  }
  if (!data.event) return <p className="py-16 text-center">{he.dashboard.noEvent}</p>
  if (!draft)
    return (
      <p role="alert" className="py-16 text-center">
        {t.unsupported}
      </p>
    )
  return (
    <section
      className="saved-event-details mx-auto w-full max-w-[450px] px-[15px] pt-5 md:mt-[210px] md:max-w-[420px] md:px-0 md:pt-0"
      dir="rtl"
      aria-label={he.pages.eventDetails}
    >
      <form
        onSubmit={(event) => {
          event.preventDefault()
          void save()
        }}
      >
        <fieldset disabled={isSaving} className="min-w-0">
          <EventDetailsFields
            draft={draft}
            onDraftChange={setDraft}
            errors={hasSubmitted ? errors : {}}
            isSavedEvent
          />
          <div className="mt-5 flex gap-[27px]">
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setDraft(original)
                setHasSubmitted(false)
              }}
              className="h-10 flex-1 text-[16px] md:hidden"
            >
              {he.eventDetails.cancel}
            </Button>
            <Button
              type="submit"
              disabled={isSaving}
              aria-busy={isSaving}
              className="h-10 flex-1 text-[16px] font-bold md:text-[18px]"
            >
              {t.save}
            </Button>
          </div>
        </fieldset>
      </form>
      <GuestAddDrawer controller={addition} />
    </section>
  )
}

export function SavedEventDetailsPage(): React.JSX.Element {
  const auth = useAuth()
  const userId = auth.status === AuthStatus.SignedIn ? auth.user?.id : undefined
  const [data, setData] = useState<DashboardData | null>(null)
  const [hasError, setHasError] = useState(false)
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    if (!userId) return
    let active = true
    setData(null)
    setHasError(false)
    void loadGuestList(userId)
      .then((result) => {
        if (!active) return
        if (result.ok) setData(result.data)
        else setHasError(true)
      })
      .catch(() => {
        if (active) setHasError(true)
      })
    return () => {
      active = false
    }
  }, [userId, attempt])
  if (hasError)
    return (
      <div role="alert" className="py-16 text-center">
        <p>{he.guestCreation.loadError}</p>
        <Button onClick={() => setAttempt((value) => value + 1)}>{he.guestCreation.retry}</Button>
      </div>
    )
  if (!data || !userId) return <PageLoader />
  return <EventDetailsContent key={`${userId}:${data.event?.id}`} data={data} userId={userId} />
}
