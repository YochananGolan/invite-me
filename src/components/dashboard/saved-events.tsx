'use client'

import dayjs from 'dayjs'
import Link from 'next/link'
import { useEffect, useState } from 'react'

import { he } from '@/i18n/he'
import { AuthStatus } from '@/services/auth/auth-state'
import { useAuth } from '@/services/auth/use-auth'
import { getDraftResumePath, listSavedGuestEvents } from '@/services/events/event-save-service'
import type { EventRow } from '@/services/events/event-row'

const t = he.guestCreation

export function SavedEvents(): React.JSX.Element {
  const auth = useAuth()
  const [events, setEvents] = useState<EventRow[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [hasError, setHasError] = useState(false)

  useEffect(() => {
    if (auth.status !== AuthStatus.SignedIn) return
    let isActive = true
    const load = async (): Promise<void> => {
      setEvents([])
      setIsLoading(true)
      setHasError(false)
      try {
        const result = await listSavedGuestEvents()
        if (!isActive) return
        if (result.ok) {
          setEvents(result.data)
        } else {
          setHasError(true)
        }
      } catch {
        if (isActive) setHasError(true)
      } finally {
        if (isActive) setIsLoading(false)
      }
    }
    void load()
    return () => {
      isActive = false
    }
  }, [auth.status, auth.user?.id])

  if (auth.status !== AuthStatus.SignedIn) return <></>

  return (
    <section dir="rtl" className="mt-8 rounded-lg border border-neutral-300 p-5">
      <h2 className="text-lg font-medium text-neutral-900">{t.savedEventsTitle}</h2>
      {isLoading ? (
        <p role="status" className="mt-3 text-neutral-600">
          {t.loadingEvents}
        </p>
      ) : hasError ? (
        <p role="alert" className="mt-3 text-danger">
          {t.loadEventsError}
        </p>
      ) : events.length === 0 ? (
        <p className="mt-3 text-neutral-600">{t.noSavedEvents}</p>
      ) : (
        <ul className="mt-4 space-y-3">
          {events.map((event) => (
            <li
              key={event.id}
              className="flex flex-wrap items-center justify-between gap-3 border-b border-neutral-200 pb-3 last:border-0 last:pb-0"
            >
              <div>
                <p className="font-medium">{event.event_type || t.unnamedEvent}</p>
                {event.created_at && (
                  <p className="text-sm text-neutral-600" dir="ltr">
                    {dayjs(event.created_at).format('DD.MM.YYYY')}
                  </p>
                )}
              </div>
              <Link
                href={getDraftResumePath(event)}
                className="cursor-pointer rounded-full border border-primary px-4 py-2 text-primary hover:bg-primary hover:text-white focus-visible:outline-2 focus-visible:outline-primary"
              >
                {event.event_details?.progress_step === 4
                  ? he.invitationSending.resumeDraft
                  : t.resumeGuests}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
