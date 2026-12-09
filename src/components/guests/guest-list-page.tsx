'use client'

import { PageLoader } from '@/components/base/page-loader'

import { useCallback, useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/base/button'
import { Select } from '@/components/base/select'
import { Dialog } from '@/components/base/dialog'
import { useShellPage } from '@/components/shell/shell-page-context'
import { ROUTES } from '@/components/shell/nav-items'
import { filterGuestList, guestName, type GuestFilter } from '@/domain/guest-list'
import { he } from '@/i18n/he'
import { AuthStatus } from '@/services/auth/auth-state'
import { useAuth } from '@/services/auth/use-auth'
import type { DashboardData } from '@/services/events/dashboard-service'
import { loadGuestList } from '@/services/guests/guest-list-service'
import type { GuestRow } from '@/services/guests/guest-row'
import { GuestAddDrawer } from './guest-add-drawer'
import { GuestAddLauncher } from './guest-add-launcher'
import { useGuestAddition, type AddGuestMethod } from './use-guest-addition'
import { GuestListFilter, GuestListSearch } from './guest-list-controls'
import { GuestDesktopSearch } from './guest-desktop-search'
import { GuestListRows } from './guest-list-rows'
import { GuestDeleteDialog } from './guest-delete-dialog'
import { useGuestDeletion } from './use-guest-deletion'
import './guest-list.css'
import { GuestReports } from './guest-reports'
import { GuestQuotaDialog } from './guest-quota-dialog'
import { useGuestResend } from './use-guest-resend'
import { LocalProviderMockNotice } from '@/components/create/local-provider-mock-notice'

const t = he.guestList

export function GuestListContent({
  data,
  initialFilter = 'all',
  onFilterChange,
}: {
  data: DashboardData
  initialFilter?: GuestFilter | null
  onFilterChange?: (filter: GuestFilter) => void
}): React.JSX.Element {
  const [guests, setGuests] = useState(data.guests)
  const [selectedFilter, setFilter] = useState<GuestFilter | null>(initialFilter)
  const filter = selectedFilter ?? 'all'
  const isReports = selectedFilter === null
  useEffect(() => setFilter(initialFilter), [initialFilter])
  const changeFilter = useCallback(
    (next: GuestFilter) => {
      setFilter(next)
      onFilterChange?.(next)
    },
    [onFilterChange],
  )
  const [query, setQuery] = useState('')
  const [visibleLimit, setVisibleLimit] = useState(100)
  useEffect(() => setVisibleLimit(100), [query, filter])
  const [isSearchOpen, setIsSearchOpen] = useState(false)
  const [isDesktopSearchOpen, setIsDesktopSearchOpen] = useState(false)
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set())
  useEffect(() => setSelectedIds(new Set()), [filter, query])
  const canSelect = !isReports
  const [fallbackChannel, setFallbackChannel] = useState<'sms' | 'whatsapp'>('whatsapp')
  const isSelectable = (guest: GuestRow): boolean => Boolean(guest.phone)
  const selected = guests.filter((guest) => selectedIds.has(guest.id) && isSelectable(guest))
  const hasUnsentSelection = selected.some((guest) => !guest.invitation_channel)
  const handleResent = useCallback(
    (ids: string[]) =>
      setSelectedIds((current) => new Set([...current].filter((id) => !ids.includes(id)))),
    [],
  )
  const resend = useGuestResend(data.event, selected, handleResent, fallbackChannel)
  const [notesGuest, setNotesGuest] = useState<GuestRow | null>(null)
  const deletion = useGuestDeletion((guestId) => {
    setGuests((current) => current.filter((row) => row.id !== guestId))
    setSelectedIds((current) => {
      const next = new Set(current)
      next.delete(guestId)
      return next
    })
  })
  const onAdded = useCallback(
    (added: GuestRow[]) => {
      setGuests((current) => [...current, ...added])
      changeFilter('all')
      setQuery('')
    },
    [changeFilter],
  )
  const onUpdated = useCallback((updated: GuestRow) => {
    setGuests((current) => current.map((guest) => (guest.id === updated.id ? updated : guest)))
  }, [])
  const addition = useGuestAddition(data.event?.id ?? null, onAdded, onUpdated, setGuests)
  const { setMethod, setMessage } = addition
  const openMethod = useCallback(
    (method: AddGuestMethod) => {
      setMessage('')
      setMethod(method)
    },
    [setMessage, setMethod],
  )
  const filtered = useMemo(() => filterGuestList(guests, filter, query), [guests, filter, query])
  const titleControl = useMemo(
    () =>
      isReports ? undefined : (
        <GuestListFilter value={filter} onChange={changeFilter} count={filtered.length} />
      ),
    [filter, filtered.length, isReports, changeFilter],
  )
  const mobileTitleControl = useMemo(
    () =>
      isReports ? (
        <h1 className="text-[16px] font-medium text-danger">{t.mobileReportsTitle}</h1>
      ) : (
        <GuestListFilter value={filter} onChange={changeFilter} count={filtered.length} isMobile />
      ),
    [filter, filtered.length, isReports, changeFilter],
  )
  const mobileHeaderControl = useMemo(
    () => (
      <GuestListSearch
        query={query}
        onQueryChange={setQuery}
        isOpen={isSearchOpen}
        onOpenChange={setIsSearchOpen}
      />
    ),
    [query, isSearchOpen],
  )
  const desktopHeaderControl = useMemo(
    () =>
      isReports ? undefined : (
        <GuestDesktopSearch
          query={query}
          onQueryChange={setQuery}
          isOpen={isDesktopSearchOpen}
          onOpenChange={setIsDesktopSearchOpen}
        />
      ),
    [query, isDesktopSearchOpen, isReports],
  )
  useShellPage({
    title: isReports ? t.reportsTitle : he.pages.guests,
    titleControl,
    mobileTitleControl,
    mobileHeaderControl: isReports ? undefined : mobileHeaderControl,
    desktopHeaderControl,
    isDashboard: true,
    remainingSends: resend.remaining,
    onAddGuest: data.event ? openMethod : undefined,
    inviteHref: data.event ? undefined : ROUTES.create,
  })

  const selectGuest = (id: string, isSelected: boolean): void => {
    setSelectedIds((current) => {
      const next = new Set(current)
      if (isSelected) next.add(id)
      else next.delete(id)
      return next
    })
  }
  return (
    <section
      className={`guest-list px-[15px] pt-[5px] md:px-10 md:pt-0 ${canSelect && selected.length ? 'pb-[180px] md:pb-[120px]' : ''}`}
      dir="rtl"
      aria-label={he.pages.guests}
    >
      <h1 className="sr-only">{he.pages.guests}</h1>
      {!data.event ? (
        <div className="py-16 text-center">
          <p>{he.dashboard.noEvent}</p>
          <Link href={ROUTES.create} className="mt-4 inline-block text-primary underline">
            {he.invitationSending.resumeDraft}
          </Link>
        </div>
      ) : (
        <>
          {isReports ? (
            <GuestReports onSelect={changeFilter} />
          ) : filtered.length ? (
            <GuestListRows
              guests={filtered.slice(0, visibleLimit)}
              deletingIds={deletion.deletingIds}
              selectedIds={selectedIds}
              onSelect={selectGuest}
              canSelect={canSelect}
              isSending={resend.isBusy || resend.isBuying}
              isSelectable={isSelectable}
              onSelectAll={(isSelected) =>
                setSelectedIds((current) => {
                  const next = new Set(current)
                  for (const guest of filtered.filter(isSelectable)) {
                    if (isSelected) next.add(guest.id)
                    else next.delete(guest.id)
                  }
                  return next
                })
              }
              onRemove={deletion.requestDeletion}
              onNotes={setNotesGuest}
              onEdit={addition.editGuest}
            />
          ) : (
            <p role="status" className="py-16 text-center">
              {guests.length ? t.noResults : he.guestCreation.empty}
            </p>
          )}
          {!isReports && filtered.length > visibleLimit && (
            <button
              type="button"
              onClick={() => setVisibleLimit((current) => current + 100)}
              className="my-5 cursor-pointer text-primary underline"
            >
              {he.guestCreation.showMore} ({Math.min(visibleLimit, filtered.length)}/
              {filtered.length})
            </button>
          )}
          {!isReports && selected.length === 0 && (
            <GuestAddLauncher onSelect={openMethod} isMobile />
          )}
          <GuestAddDrawer controller={addition} />
          <GuestDeleteDialog controller={deletion} />
          {canSelect && selected.length > 0 && (
            <div className="fixed right-[15px] bottom-[74px] left-[15px] z-20 flex min-h-[66px] flex-col items-center justify-center gap-2 bg-neutral-200 p-3 md:right-[115px] md:bottom-0 md:left-10">
              {hasUnsentSelection && (
                <div className="flex flex-wrap items-center justify-center gap-3 text-sm">
                  <span>{he.guestResend.newGuestChannel}</span>
                  <Select
                    ariaLabel={he.guestResend.newGuestChannel}
                    value={fallbackChannel}
                    isDisabled={resend.isBusy || resend.isBuying}
                    onValueChange={(value) =>
                      setFallbackChannel(value === 'sms' ? 'sms' : 'whatsapp')
                    }
                    options={[
                      { value: 'whatsapp', label: 'WhatsApp' },
                      { value: 'sms', label: 'SMS' },
                    ]}
                    side="top"
                    className="w-[150px] max-w-full"
                    iconClassName="text-primary"
                  />
                </div>
              )}
              <Button
                variant="outline"
                disabled={resend.isBusy || resend.isBuying}
                className="h-10 w-[245px] text-base"
                onClick={() => {
                  void resend.send()
                }}
              >
                {resend.isBusy ? he.guestResend.sending : he.guestResend.send}
              </Button>
            </div>
          )}
          {resend.message && !resend.isQuotaOpen && (
            <p role="status" className="my-4 text-center text-sm text-neutral-600">
              {resend.message}
            </p>
          )}
          <GuestQuotaDialog
            open={resend.isQuotaOpen}
            remaining={resend.remaining}
            quantity={resend.quantity}
            isBuying={resend.isBuying}
            session={resend.session}
            message={resend.message}
            onQuantity={resend.setQuantity}
            onPay={(mode) => void resend.buy(mode)}
            onClose={resend.close}
            onSuccess={() => void resend.paymentSucceeded()}
            onFailure={resend.paymentFailed}
          />
          <LocalProviderMockNotice />
        </>
      )}
      <Dialog
        open={Boolean(notesGuest)}
        onOpenChange={(isOpen) => {
          if (!isOpen) setNotesGuest(null)
        }}
        title={`${t.notes}: ${notesGuest ? guestName(notesGuest) : ''}`}
        description={t.notes}
        closeLabel={he.guestCreation.close}
      >
        {notesGuest?.allergy_note?.trim() && (
          <div className="space-y-1">
            <h3 className="font-medium">{he.rsvp.allergies}</h3>
            <p className="whitespace-pre-wrap text-right" dir="auto">
              {notesGuest.allergy_note}
            </p>
          </div>
        )}
        {notesGuest?.notes?.trim() && (
          <div className="mt-4 space-y-1">
            <h3 className="font-medium">{he.rsvp.notes}</h3>
            <p className="whitespace-pre-wrap text-right" dir="auto">
              {notesGuest.notes}
            </p>
          </div>
        )}
      </Dialog>
    </section>
  )
}

export function GuestListPage({
  requestedEventId,
  initialFilter = null,
}: {
  requestedEventId?: string
  initialFilter?: GuestFilter | null
}): React.JSX.Element {
  const router = useRouter()
  const auth = useAuth()
  const userId = auth.status === AuthStatus.SignedIn ? auth.user?.id : undefined
  const [state, setState] = useState<{ data: DashboardData | null; hasError: boolean }>({
    data: null,
    hasError: false,
  })
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    if (!userId) return
    let active = true
    setState({ data: null, hasError: false })
    void loadGuestList(userId, requestedEventId)
      .then((result) => {
        if (active)
          setState(
            result.ok ? { data: result.data, hasError: false } : { data: null, hasError: true },
          )
      })
      .catch(() => {
        if (active) setState({ data: null, hasError: true })
      })
    return () => {
      active = false
    }
  }, [userId, requestedEventId, attempt])
  if (state.hasError)
    return (
      <div role="alert" className="py-16 text-center">
        <p>{he.guestCreation.loadError}</p>
        <Button onClick={() => setAttempt((value) => value + 1)}>{he.guestCreation.retry}</Button>
      </div>
    )
  if (!state.data) return <PageLoader />
  return (
    <GuestListContent
      key={`${userId}:${state.data.event?.id ?? ''}`}
      data={state.data}
      initialFilter={initialFilter}
      onFilterChange={(filter) => {
        const params = new URLSearchParams({ filter })
        if (requestedEventId) params.set('eventId', requestedEventId)
        router.push(`${ROUTES.guests}?${params.toString()}`)
      }}
    />
  )
}
