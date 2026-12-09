'use client'

import { useEffect, useRef, useState } from 'react'
import Image from 'next/image'
import dayjs from 'dayjs'
import { he } from '@/i18n/he'
import { guestService } from '@/services/guests/guest-service'
import type { GetGuestRsvpResponse } from '@/services/guests/guest-rsvp-response'
import type { SubmitGuestRsvpRequest } from '@/services/guests/guest-rsvp-request'
import {
  initialRsvpCounts,
  publicEventText,
  rsvpNavigation,
  rsvpSubmission,
  safeRsvpImage,
} from '@/domain/guest-rsvp'
import { GuestRsvpForm, RsvpChoice } from './guest-rsvp-form'

const t = he.rsvp

function EventNavigation({
  details,
}: {
  details: Record<string, unknown>
}): React.JSX.Element | null {
  const links = rsvpNavigation(details)
  if (!links.maps && !links.waze && !links.calendar) return null
  return (
    <nav
      aria-label={t.navigation}
      className="flex flex-wrap justify-center gap-4 py-5 text-[14px] text-primary"
    >
      {[
        { href: links.maps, label: t.maps, isHidden: true },
        { href: links.waze, label: t.waze, isHidden: true },
        { href: links.calendar, label: t.calendar, isHidden: true },
      ]
        .filter((link) => link.href)
        .map((link) => (
          <a
            key={link.label}
            hidden={link.isHidden}
            href={link.href}
            target="_blank"
            rel="noopener noreferrer"
            className="underline focus-visible:outline-2"
          >
            {link.label}
          </a>
        ))}
    </nav>
  )
}

function EventSummary({ details }: { details: Record<string, unknown> }): React.JSX.Element {
  const lines = Array.isArray(details.invitation_text_lines)
    ? details.invitation_text_lines.filter((line): line is string => typeof line === 'string')
    : []
  const custom = lines.length
    ? lines.join('\n')
    : publicEventText(details, 'custom_invitation_text', 'invitation_text') ||
      publicEventText(details, 'customEventDescription')
  const date = publicEventText(details, 'date', 'event_date')
  const formattedDate = date && dayjs(date).isValid() ? dayjs(date).format('DD.MM.YYYY') : date
  const time = publicEventText(details, 'time', 'event_time')
  const place = [
    publicEventText(details, 'hallName', 'hall_name'),
    publicEventText(details, 'hallAddress', 'hall_address'),
  ]
    .filter(Boolean)
    .join(', ')
  const title =
    publicEventText(details, 'title', 'event_name') ||
    ['brideName', 'groomName', 'boyName', 'girlName', 'birthdayName', 'businessName', 'hostName']
      .map((key) => publicEventText(details, key))
      .filter(Boolean)
      .join(' · ')
  return (
    <div
      className="font-assistant whitespace-pre-line text-center text-[16px] leading-[28px]"
      dir="auto"
    >
      <p>{custom || title}</p>
      {formattedDate && (
        <p>
          {t.date}: <bdi>{formattedDate}</bdi>
          {time ? (
            <>
              {' '}
              · {t.time}: <bdi>{time}</bdi>
            </>
          ) : null}
        </p>
      )}
      {place && <p>{place}</p>}
    </div>
  )
}

export function GuestRsvpPage({
  eventId,
  guestId,
}: {
  eventId: string
  guestId: string
}): React.JSX.Element {
  const [data, setData] = useState<GetGuestRsvpResponse | null>(null)
  const [loadError, setLoadError] = useState('')
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)
  const [step, setStep] = useState<'invitation' | 'details' | 'saved'>('invitation')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isApproved, setIsApproved] = useState(false)
  const pending = useRef(false)
  const active = useRef(true)
  useEffect(() => {
    active.current = true
    let live = true
    setData(null)
    setLoadError('')
    setStep('invitation')
    setError('')
    void guestService
      .getRsvp({ eventId, guestId })
      .then((result) => {
        if (!live) return
        if (result.ok) setData(result.data)
        else
          setLoadError(
            result.error.status === 404 || result.error.status === 410
              ? t.invalidLink
              : t.loadError,
          )
      })
      .catch(() => {
        if (live) setLoadError(t.loadError)
      })
    return () => {
      live = false
      active.current = false
    }
  }, [eventId, guestId, attempt])
  const submit = async (request: SubmitGuestRsvpRequest): Promise<void> => {
    if (pending.current) return
    pending.current = true
    setIsSubmitting(true)
    setError('')
    try {
      const result = await guestService.submitRsvp({ ...request, eventId, guestId })
      if (!active.current) return
      if (!result.ok) {
        setError(
          result.error.code === 'TABLE_CAPACITY_EXCEEDED'
            ? he.guestCreation.tableFull
            : result.error.code && Object.hasOwn(t.validationErrors, result.error.code)
              ? t.validationErrors[result.error.code as keyof typeof t.validationErrors]
              : t.saveError,
        )
        return
      }
      setIsApproved(result.data.data.status === 'approved')
      setStep('saved')
      setData((current) =>
        current
          ? { ...current, guest: { ...current.guest, ...request, status: result.data.data.status } }
          : null,
      )
    } catch {
      if (active.current) setError(t.saveError)
    } finally {
      pending.current = false
      if (active.current) setIsSubmitting(false)
    }
  }
  const preview = data ? safeRsvpImage(data.invitationPreview?.url || data.invitationUrl) : ''
  return (
    <main className="relative isolate min-h-dvh overflow-x-clip bg-white" dir="rtl">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[544px] overflow-hidden"
      >
        <div className="absolute left-1/2 h-[545px] w-[1924px] -translate-x-1/2 opacity-[0.57]">
          <Image
            src="/rsvp/background.png"
            alt=""
            fill
            priority
            sizes="1924px"
            className="object-cover object-top"
          />
        </div>
        <div className="absolute inset-0 bg-gradient-to-t from-white to-transparent" />
      </div>
      <div
        className={`mx-auto w-full max-w-[400px] px-5 ${step === 'details' ? 'pt-5' : step === 'invitation' ? 'pt-8 md:pt-12' : 'pt-[190px]'}`}
      >
        {loadError ? (
          <section role="alert" className="space-y-5 text-center">
            <h1>{loadError}</h1>
            <button
              type="button"
              onClick={() => setAttempt((current) => current + 1)}
              className="cursor-pointer text-primary underline"
            >
              {t.retry}
            </button>
          </section>
        ) : !data ? (
          <p role="status" className="text-center">
            {t.loading}
          </p>
        ) : step === 'saved' ? (
          <section role="status" className="flex flex-col items-center gap-[50px] pt-0 text-center">
            <Image src="/rsvp/success.svg" alt="" width={152} height={152} priority />
            <div className="text-[18px] font-medium">
              <h1 className="text-success">{t.thanks}</h1>
              <p className="text-success">{isApproved ? t.saved : t.rejected}</p>
              {isApproved &&
                typeof data.guest.table_number === 'string' &&
                data.guest.table_number.trim() && (
                  <p className="mt-[5px]">
                    {t.table}: <bdi>{data.guest.table_number}</bdi>
                  </p>
                )}
            </div>
            <EventNavigation details={data.eventDetails} />
            <button
              type="button"
              hidden
              onClick={() => setStep('details')}
              className="cursor-pointer text-sm text-primary underline"
            >
              {t.edit}
            </button>
          </section>
        ) : step === 'details' ? (
          <GuestRsvpForm data={data} isSubmitting={isSubmitting} onSubmit={submit} />
        ) : (
          <section className="space-y-10">
            <h1 className="font-assistant text-center text-[16px] font-semibold leading-[20px] text-danger">
              {t.hello} {data.guest.first_name},<br />
              {t.introduction}
            </h1>
            <div
              className={`mx-auto grid max-w-full grid-cols-1 justify-items-center gap-6 ${preview ? 'w-fit' : 'w-full'}`}
            >
              {preview ? (
                <Image
                  src={preview}
                  alt={t.invitationAlt}
                  width={600}
                  height={850}
                  unoptimized
                  className="h-auto max-h-[520px] w-auto max-w-full object-contain"
                />
              ) : (
                <EventSummary details={data.eventDetails} />
              )}
              <div className="flex w-0 min-w-full justify-center gap-3">
                <RsvpChoice
                  label={t.attending}
                  disabled={isSubmitting}
                  onClick={() => setStep('details')}
                />
                <RsvpChoice
                  label={isSubmitting ? t.saving : t.notAttending}
                  isDecline
                  disabled={isSubmitting}
                  onClick={() =>
                    void submit(
                      rsvpSubmission(eventId, guestId, initialRsvpCounts(data.guest), [], false),
                    )
                  }
                />
              </div>
            </div>
            <EventNavigation details={data.eventDetails} />
          </section>
        )}
        {error && (
          <p role="alert" className="mt-5 text-center text-sm text-danger">
            {error}
          </p>
        )}
      </div>
    </main>
  )
}
