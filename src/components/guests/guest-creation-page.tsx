'use client'

import Image from 'next/image'
import { useRouter, useSearchParams } from 'next/navigation'
import { useCallback, useEffect, useRef, useState } from 'react'

import { Button } from '@/components/base/button'
import { PageLoader } from '@/components/base/page-loader'
import { GuestAddDrawer } from './guest-add-drawer'
import { useGuestAddition, type AddGuestMethod } from './use-guest-addition'
import { GuestCreationRows } from './guest-creation-rows'
import { GuestDeleteDialog } from './guest-delete-dialog'
import { useGuestDeletion } from './use-guest-deletion'
import { AuthenticatedCreationShell } from '@/components/create/authenticated-creation-shell'
import { he } from '@/i18n/he'
import { AuthStatus } from '@/services/auth/auth-state'
import { useAuth } from '@/services/auth/use-auth'
import {
  clearCreatedEventId,
  getSavedEvent,
  readCreatedEventId,
  saveCurrentEvent,
  advanceToPackages,
} from '@/services/events/event-save-service'
import type { GuestRow } from '@/services/guests/guest-row'
import { listEventGuests } from '@/services/guests/guest-creation-service'
import { ACTIVE_EVENT_REDIRECT, getCurrentEvent } from '@/services/events/active-event-service'

type AddMethod = AddGuestMethod
const t = he.guestCreation

const methods: { key: AddMethod; label: string; lines: readonly string[] }[] = [
  { key: 'manual', label: t.manual, lines: t.manualLines },
  { key: 'excel', label: t.excel, lines: t.excelLines },
  { key: 'whatsapp', label: t.whatsapp, lines: t.whatsappLines },
]

const methodIcons: Record<AddMethod, string> = {
  manual: '/guests/add-one.svg',
  excel: '/guests/add-excel.svg',
  whatsapp: '/guests/add-whatsapp.svg',
}

// Native exports from mobile frame 821:110747; do not scale the desktop SVGs.
const emptyMobileMethodIcons: Record<AddMethod, { src: string; width: number }> = {
  manual: { src: '/guests/add-one-empty-mobile.svg', width: 36.2143 },
  excel: { src: '/guests/add-excel-empty-mobile.svg', width: 30.5336 },
  whatsapp: { src: '/guests/add-whatsapp-empty-mobile.svg', width: 36.2143 },
}

const mobileMethodIcons: Record<AddMethod, { src: string; width: number; className: string }> = {
  manual: {
    src: '/guests/add-one-mobile.svg',
    width: 30,
    className: 'h-[29px] w-[29.5px] shrink-0',
  },
  excel: { src: '/guests/add-excel-mobile.svg', width: 28, className: 'h-[29px] w-7 shrink-0' },
  whatsapp: {
    src: '/guests/add-whatsapp-mobile.svg',
    width: 28,
    className: 'h-[29px] w-7 shrink-0',
  },
}

export function GuestCreationPage(): React.JSX.Element {
  const router = useRouter()
  const searchParams = useSearchParams()
  const auth = useAuth()
  const requestedEventId = searchParams?.get('eventId') ?? null
  const [eventId, setEventId] = useState<string | null>(null)
  const [guests, setGuests] = useState<GuestRow[]>([])
  const deletion = useGuestDeletion((guestId) =>
    setGuests((current) => current.filter((guest) => guest.id !== guestId)),
  )
  const onAdded = useCallback(
    (added: GuestRow[]) => setGuests((current) => [...current, ...added]),
    [],
  )
  const guestAddition = useGuestAddition(eventId, onAdded, undefined, setGuests)
  const { setMethod, isSubmitting, setIsSubmitting, message, setMessage } = guestAddition
  const [isLoading, setIsLoading] = useState(true)
  const [isActionsOpen, setIsActionsOpen] = useState(false)
  const actionsRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!isActionsOpen) return
    const closeOnOutsideClick = (event: PointerEvent): void => {
      if (!actionsRef.current?.contains(event.target as Node)) setIsActionsOpen(false)
    }
    const closeOnEscape = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') setIsActionsOpen(false)
    }
    document.addEventListener('pointerdown', closeOnOutsideClick)
    document.addEventListener('keydown', closeOnEscape)
    return () => {
      document.removeEventListener('pointerdown', closeOnOutsideClick)
      document.removeEventListener('keydown', closeOnEscape)
    }
  }, [isActionsOpen])

  const loadGuests = useCallback(async (id: string): Promise<void> => {
    const result = await listEventGuests(id)
    if (result.ok) setGuests(result.data)
    else setMessage(t.loadError)
  }, [])

  useEffect(() => {
    if (auth.status !== AuthStatus.SignedIn || !auth.user) return
    const userId = auth.user.id
    let active = true
    const start = async (): Promise<void> => {
      try {
        const eventCheck = await getCurrentEvent()
        if (!active) return
        if (!eventCheck.ok) {
          setMessage(t.saveError)
          return
        }
        const isResumingCurrentWizard =
          eventCheck.data?.id === requestedEventId &&
          [3, 4].includes(Number(eventCheck.data?.event_details?.progress_step))
        if (eventCheck.data && !isResumingCurrentWizard) {
          clearCreatedEventId()
          active = false
          router.replace(ACTIVE_EVENT_REDIRECT)
          return
        }
        const existingId = requestedEventId ?? readCreatedEventId()
        const existing = existingId ? await getSavedEvent(existingId) : null
        if (existing?.ok && !existing.data && !requestedEventId) clearCreatedEventId()
        const result = existing
          ? existing.ok && existing.data
            ? { ok: true as const, data: existing.data }
            : requestedEventId || !existing.ok
              ? { ok: false as const }
              : { ok: false as const }
          : await saveCurrentEvent(userId)
        if (!active) return
        if (!result.ok) {
          setMessage(t.saveError)
          return
        }
        // Keep the current wizard address explicit now that its event is already active.
        if (!requestedEventId)
          router.replace(`/create/guests?eventId=${encodeURIComponent(result.data.id)}`)
        setEventId(result.data.id)
        await loadGuests(result.data.id)
      } catch {
        if (active) setMessage(t.saveError)
      } finally {
        if (active) setIsLoading(false)
      }
    }
    void start()
    return () => {
      active = false
    }
  }, [auth.status, auth.user, requestedEventId, loadGuests, router])

  const openMethod = (next: AddMethod): void => {
    setMethod(next)
    setIsActionsOpen(false)
    setMessage('')
  }

  const continueToPackages = async (): Promise<void> => {
    if (!eventId || isSubmitting) return
    setIsSubmitting(true)
    try {
      const result = await advanceToPackages(eventId)
      if (!result.ok) {
        setMessage(t.saveError)
        return
      }
      router.push(`/create/packages?eventId=${encodeURIComponent(eventId)}`)
    } catch {
      setMessage(t.saveError)
    } finally {
      setIsSubmitting(false)
    }
  }

  const renderMethods = (variant: 'empty' | 'sidebar' | 'floating'): React.JSX.Element => (
    <div
      className={
        variant === 'empty'
          ? 'mx-auto flex w-fit flex-col items-start gap-[22px] md:w-full md:flex-row-reverse md:justify-center md:gap-10'
          : `flex flex-col items-start ${variant === 'floating' ? 'gap-[15px]' : 'gap-10'}`
      }
    >
      {methods.map((item) => (
        <button
          key={item.key}
          type="button"
          onClick={() => openMethod(item.key)}
          className={`flex cursor-pointer items-center justify-start bg-transparent text-primary hover:underline focus-visible:outline-2 focus-visible:outline-primary ${variant === 'empty' ? 'gap-[7.545px] md:gap-2.5' : 'w-full gap-2.5'}`}
        >
          {variant === 'empty' && (
            <Image
              src={emptyMobileMethodIcons[item.key].src}
              alt=""
              width={emptyMobileMethodIcons[item.key].width}
              height={36.2143}
              className="shrink-0 md:hidden"
            />
          )}
          <Image
            src={variant === 'floating' ? mobileMethodIcons[item.key].src : methodIcons[item.key]}
            alt=""
            width={
              variant === 'floating'
                ? mobileMethodIcons[item.key].width
                : item.key === 'excel'
                  ? 40.4706
                  : 48
            }
            height={variant === 'floating' ? 29 : 48}
            className={
              variant === 'floating'
                ? mobileMethodIcons[item.key].className
                : variant === 'empty'
                  ? 'hidden shrink-0 md:block'
                  : 'shrink-0'
            }
          />
          <span
            className={
              variant === 'floating'
                ? 'whitespace-nowrap text-right text-base leading-normal'
                : `flex flex-col whitespace-nowrap text-right ${variant === 'empty' ? 'text-[14px] leading-[13.58px] md:text-[18px] md:leading-[18px]' : 'text-[18px] leading-[18px]'}`
            }
            aria-hidden="true"
          >
            {variant === 'floating'
              ? item.label
              : item.lines.map((line) => <span key={line}>{line}</span>)}
          </span>
          <span className="sr-only">{item.label}</span>
        </button>
      ))}
    </div>
  )

  return (
    <AuthenticatedCreationShell title={t.title} currentStep={3}>
      <div>
        {isLoading ? (
          <PageLoader />
        ) : (
          <>
            {message && (
              <p role="alert" className="mt-3 text-danger">
                {message}
              </p>
            )}
            {!eventId ? (
              <Button onClick={() => window.location.reload()} className="mt-5">
                {t.retry}
              </Button>
            ) : guests.length === 0 ? (
              <section className="mx-auto mt-20 flex max-w-[750px] flex-col items-center gap-5 text-center md:mt-[200px] md:gap-9">
                <h2 className="max-w-[260px] text-[16px] font-normal text-black md:max-w-none md:text-[24px] md:font-medium">
                  {t.intro}
                </h2>
                {renderMethods('empty')}
              </section>
            ) : (
              <section className="grid gap-7 md:mt-[42px] md:grid-cols-[minmax(146px,1fr)_minmax(0,962px)] md:gap-6 md:pe-3">
                <aside className="hidden md:block">{renderMethods('sidebar')}</aside>
                <GuestCreationRows
                  guests={guests}
                  deletingIds={deletion.deletingIds}
                  onRemove={(guestId) => {
                    const guest = guests.find((row) => row.id === guestId)
                    if (guest) deletion.requestDeletion(guest)
                  }}
                />
              </section>
            )}
          </>
        )}
      </div>
      {guests.length > 0 && eventId && (
        <div ref={actionsRef} className="fixed right-[15px] bottom-[59px] z-30 md:hidden">
          <div
            id="guest-add-methods"
            inert={!isActionsOpen}
            aria-hidden={!isActionsOpen}
            className={`absolute right-5 bottom-[23px] w-max origin-bottom-right rounded-[5px] border border-neutral-300 bg-white p-[15px] shadow-[0_1px_4px_rgba(0,0,0,0.25)] transition-[opacity,transform] duration-200 ease-out motion-reduce:transition-none ${isActionsOpen ? 'translate-y-0 scale-100 opacity-100' : 'pointer-events-none translate-y-2 scale-95 opacity-0'}`}
          >
            {renderMethods('floating')}
          </div>
          <button
            type="button"
            aria-label={t.actions}
            aria-controls="guest-add-methods"
            aria-expanded={isActionsOpen}
            onClick={() => setIsActionsOpen((value) => !value)}
            className="relative flex size-[45px] cursor-pointer items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-primary"
          >
            <span
              className={`pointer-events-none absolute -top-[3px] -left-1 size-[53px] ${isActionsOpen ? '-rotate-45' : ''}`}
            >
              <Image src="/guests/menu/creation-add.png" alt="" width={53} height={53} />
            </span>
          </button>
        </div>
      )}
      {guests.length > 0 && (
        <div className="fixed bottom-[30px] left-[30px] hidden md:flex">
          <Button
            className="h-[46px] w-[167px] border-[3px] border-white"
            disabled={!eventId || isSubmitting}
            onClick={() => void continueToPackages()}
          >
            {t.continue}
          </Button>
        </div>
      )}
      {guests.length > 0 && eventId && (
        <button
          type="button"
          disabled={isSubmitting}
          onClick={() => void continueToPackages()}
          className="fixed bottom-[59px] left-[15px] z-20 h-[38px] cursor-pointer rounded-full bg-primary px-6 text-sm font-bold text-white disabled:cursor-wait disabled:opacity-50 md:hidden"
        >
          {t.continue}
        </button>
      )}

      <GuestAddDrawer controller={guestAddition} />
      <GuestDeleteDialog controller={deletion} />
    </AuthenticatedCreationShell>
  )
}
