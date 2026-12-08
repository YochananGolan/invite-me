'use client'

import { useEffect, useState } from 'react'
import dayjs from 'dayjs'
import { useShellPage } from '@/components/shell/shell-page-context'
import { useAuth } from '@/services/auth/use-auth'
import { listPastEvents } from '@/services/events/past-events-service'
import {
  listEventGuests,
  createGuestSampleWorkbook,
} from '@/services/guests/guest-creation-service'
import type { EventRow } from '@/services/events/event-row'
import type { GuestRow } from '@/services/guests/guest-row'
import { eventDate } from '@/domain/dashboard'
import { mediaRepository } from '@/services/invitation-document/media-repository'
import { GuestListRows } from '@/components/guests/guest-list-rows'
import { Dialog } from '@/components/base/dialog'
import { Button } from '@/components/base/button'
import { PageLoader } from '@/components/base/page-loader'
import { he } from '@/i18n/he'
import '@/components/guests/guest-list.css'
import './past-events.css'

const noop = (): void => {}
const emptyIds = new Set<string>()
export function PastEventsContent(): React.JSX.Element {
  const userId = useAuth().user?.id
  const [events, setEvents] = useState<EventRow[] | null>(null)
  const [selected, setSelected] = useState<EventRow | null>(null)
  const [guests, setGuests] = useState<GuestRow[] | null>(null)
  const [error, setError] = useState('')
  const [guestError, setGuestError] = useState('')
  const [isExporting, setIsExporting] = useState(false)
  const t = he.pastEvents
  useShellPage({ title: t.title, isDashboard: true })
  useEffect(() => {
    let live = true
    setEvents(null)
    setSelected(null)
    setError('')
    if (userId)
      void listPastEvents()
        .then((result) => {
          if (live) {
            if (result.ok) setEvents(result.data)
            else setError(he.guestCreation.loadEventsError)
          }
        })
        .catch(() => {
          if (live) setError(he.guestCreation.loadEventsError)
        })
    return () => {
      live = false
    }
  }, [userId])
  useEffect(() => {
    let live = true
    setGuests(null)
    setGuestError('')
    if (selected)
      void listEventGuests(selected.id)
        .then((result) => {
          if (live) {
            if (result.ok) setGuests(result.data)
            else setGuestError(he.guestCreation.loadError)
          }
        })
        .catch(() => {
          if (live) setGuestError(he.guestCreation.loadError)
        })
    return () => {
      live = false
    }
  }, [selected])
  const exportGuests = async (): Promise<void> => {
    if (!guests || isExporting) return
    setIsExporting(true)
    try {
      const blob = await createGuestSampleWorkbook(guests)
      const url = URL.createObjectURL(blob),
        link = document.createElement('a')
      link.href = url
      const type = (selected?.event_type || he.guestCreation.unnamedEvent)
        .replace(/[<>:"/\\|?*]/g, '-')
        .trim()
      const date = selected ? eventDate(selected) : null
      link.download = [type, date].filter(Boolean).join('-') + '.xlsx'
      link.click()
      window.setTimeout(() => URL.revokeObjectURL(url), 1000)
    } catch {
      setGuestError(t.exportError)
    } finally {
      setIsExporting(false)
    }
  }
  return (
    <section
      className="px-[15px] pt-[15px] md:px-8 md:pt-[30px] min-[1100px]:px-10"
      dir="rtl"
      aria-label={t.title}
    >
      {error ? (
        <p role="alert" className="py-10 text-center text-danger">
          {error}
        </p>
      ) : !events ? (
        <PageLoader />
      ) : !events.length ? (
        <p className="py-10 text-center">{t.empty}</p>
      ) : (
        <ul className="past-events-grid">
          {events.map((event) => (
            <li key={event.id}>
              <button
                type="button"
                onClick={() => {
                  setGuests(null)
                  setGuestError('')
                  setSelected(event)
                }}
                className="past-event-card relative block w-full cursor-pointer overflow-hidden border border-neutral-300 bg-neutral-200 focus-visible:outline-2 focus-visible:outline-primary"
              >
                {event.invitation_path && (
                  <img
                    src={mediaRepository.previewUrl(event.invitation_path)}
                    alt={t.previewAlt}
                    className="absolute inset-0 size-full object-cover"
                  />
                )}
                <span
                  aria-hidden="true"
                  className="absolute inset-x-0 bottom-0 h-[50.22%] bg-[linear-gradient(to_bottom,transparent,white_71.635%)]"
                />
                <div className="past-event-caption absolute inset-x-0 text-center text-black">
                  <p className="font-medium">{event.event_type}</p>
                  <p dir="ltr">
                    {eventDate(event) ? dayjs(eventDate(event)).format('DD.MM.YYYY') : ''}
                  </p>
                </div>
              </button>
            </li>
          ))}
        </ul>
      )}
      <Dialog
        open={Boolean(selected)}
        onOpenChange={(open) => {
          if (!open) setSelected(null)
        }}
        title={`${selected?.event_type ?? ''} — ${he.pages.guests}`}
        description={t.title}
        closeLabel={he.guestCreation.close}
        className="max-w-[1400px]"
        footer={
          <Button disabled={!guests || isExporting} onClick={() => void exportGuests()}>
            {t.export}
          </Button>
        }
      >
        {guestError && (
          <p role="alert" className="text-center text-danger">
            {guestError}
          </p>
        )}
        {!guests ? (
          !guestError && <PageLoader />
        ) : !guests.length ? (
          <p>{he.guestCreation.empty}</p>
        ) : (
          <div className="guest-list" dir="rtl">
            <GuestListRows
              guests={guests}
              isReadOnly
              deletingIds={emptyIds}
              selectedIds={emptyIds}
              onSelect={noop}
              onSelectAll={noop}
              onRemove={noop}
              onNotes={noop}
              onEdit={noop}
            />
          </div>
        )}
      </Dialog>
    </section>
  )
}
