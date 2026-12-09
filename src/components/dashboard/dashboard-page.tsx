'use client'

import { PageLoader } from '@/components/base/page-loader'

import Image from 'next/image'
import { useCallback, useEffect, useState } from 'react'
import dayjs from 'dayjs'

import { buildGuestRsvpStats } from '@/domain/guestStats'
import { eventDate, getEventCountdown } from '@/domain/dashboard'
import { he } from '@/i18n/he'
import { AuthStatus } from '@/services/auth/auth-state'
import { useAuth } from '@/services/auth/use-auth'
import { loadDashboard, type DashboardData } from '@/services/events/dashboard-service'
import { useShellPage } from '@/components/shell/shell-page-context'
import { ROUTES } from '@/components/shell/nav-items'
import { GuestAddDrawer } from '@/components/guests/guest-add-drawer'
import { GuestAddLauncher } from '@/components/guests/guest-add-launcher'
import { useGuestAddition, type AddGuestMethod } from '@/components/guests/use-guest-addition'
import type { GuestRow } from '@/services/guests/guest-row'
import { DashboardChart } from './dashboard-charts'
import { DashboardTables } from './dashboard-tables'
import './dashboard.css'
import { ActiveEventNotice } from './active-event-notice'

const t = he.dashboard

export function DashboardContent({ data }: { data: DashboardData }): React.JSX.Element {
  const [now, setNow] = useState(() => dayjs())
  const event = data.event
  const [addedGuests, setAddedGuests] = useState<GuestRow[]>([])
  const onAdded = useCallback(
    (guests: GuestRow[]) => setAddedGuests((current) => [...current, ...guests]),
    [],
  )
  const guestAddition = useGuestAddition(event?.id ?? null, onAdded)
  const { setMethod, setMessage } = guestAddition
  const openGuestMethod = useCallback(
    (method: AddGuestMethod) => {
      setMessage('')
      setMethod(method)
    },
    [setMessage, setMethod],
  )
  useEffect(() => {
    const timer = window.setInterval(() => setNow(dayjs()), 30_000)
    return () => window.clearInterval(timer)
  }, [])
  const date = event ? eventDate(event) : null
  const title = event
    ? `${t.titleOf} ${event.event_type ?? ''} ${date ? dayjs(date).format('DD.MM.YYYY') : ''}`
    : t.title
  useShellPage({
    title,
    remainingSends: event
      ? Math.max(0, (event.allowed_guests ?? 0) - event.messages_sent_count)
      : 0,
    inviteHref: event ? `${ROUTES.guests}?eventId=${encodeURIComponent(event.id)}` : ROUTES.create,
    isDashboard: true,
    onAddGuest: event ? openGuestMethod : undefined,
  })
  if (!event)
    return (
      <section className="flex flex-1 items-center justify-center px-6 py-8 text-center" dir="rtl">
        <p>{t.noEvent}</p>
      </section>
    )
  const stats = buildGuestRsvpStats([...data.guests, ...addedGuests])
  const countdown = getEventCountdown(event, now)
  const details = event.event_details ?? {}
  const hallName = String(details.hallName ?? details.hall_name ?? details.location ?? '')
  const address = String(details.hallAddress ?? details.hall_address ?? details.address ?? '')
  const tableCount = Math.min(
    500,
    Math.max(
      0,
      Math.floor(Number(details.tableCount ?? details.table_count ?? details.tables_count) || 0),
    ),
  )
  return (
    <div className="dashboard" dir="rtl">
      {data.isMock && (
        <p className="sr-only" role="status">
          {t.mock}
        </p>
      )}
      <div className="dashboard-overview">
        <section className="dashboard-card dashboard-event" aria-label={t.startsIn}>
          <h2 className="dashboard-heading">{t.startsIn}</h2>
          <div className="dashboard-countdown" dir="ltr">
            {[t.days, t.hours, t.minutes].map((label, index) => (
              <div key={label}>
                <span>{countdown[index]}</span>
                <span dir="rtl">{label}</span>
              </div>
            ))}
          </div>
          <div className="dashboard-event-details">
            <div>
              <Image
                className="hidden md:block"
                src="/dashboard/date.svg"
                alt=""
                width={44}
                height={44}
              />
              <Image
                className="md:hidden"
                src="/dashboard/date-mobile.svg"
                alt=""
                width={34}
                height={35}
              />
              <p>
                {t.eventDate}
                <br />
                <bdi>{date ? dayjs(date).format('D.M.YYYY') : t.missing}</bdi>
              </p>
            </div>
            <div>
              <Image
                className="hidden md:block"
                src="/dashboard/location.svg"
                alt=""
                width={45}
                height={44}
              />
              <Image
                className="md:hidden"
                src="/dashboard/location-mobile.svg"
                alt=""
                width={34}
                height={35}
              />
              <p>
                {hallName || t.missing}
                <br />
                {address}
              </p>
            </div>
          </div>
        </section>
        <div className="dashboard-statistics">
          <DashboardChart
            title={t.invitedSummary}
            mobileTitleLines={t.invitedSummaryMobileLines}
            total={stats.totalApprovedGuests}
            values={[
              { label: t.adults, value: stats.summary.adults, color: '#2e873e' },
              { label: t.children, value: stats.summary.children, color: '#006ea4' },
            ]}
          />
          <DashboardChart
            title={t.rsvpSummary}
            mobileTitleLines={t.rsvpSummaryMobileLines}
            total={stats.totalRsvp}
            values={[
              {
                label: t.approved,
                mobileLabel: t.approvedMobile,
                value: stats.statusSummary.approved,
                color: '#2e873e',
              },
              {
                label: t.pending,
                mobileLabel: t.pendingMobile,
                value: stats.statusSummary.pending,
                color: '#cc4d00',
                desktopLegendColor: '#707070',
              },
              { label: t.rejected, value: stats.statusSummary.rejected, color: '#c70700' },
            ]}
          />
        </div>
      </div>
      <DashboardTables tables={stats.tableSummary} tableCount={tableCount} />
      <GuestAddLauncher isMobile onSelect={openGuestMethod} />
      <GuestAddDrawer controller={guestAddition} />
    </div>
  )
}

export function DashboardPage({
  showActiveEventNotice = false,
}: {
  showActiveEventNotice?: boolean
}): React.JSX.Element {
  const auth = useAuth()
  const [data, setData] = useState<DashboardData | null>(null)
  const [hasError, setHasError] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const userId = auth.user?.id
  useEffect(() => {
    if (auth.status !== AuthStatus.SignedIn || !userId) return
    let live = true
    const load = async (): Promise<void> => {
      setData(null)
      setHasError(false)
      try {
        const result = await loadDashboard(userId)
        if (!live) return
        if (result.ok) setData(result.data)
        else setHasError(true)
      } catch {
        if (live) setHasError(true)
      }
    }
    void load()
    return () => {
      live = false
    }
  }, [auth.status, userId, attempt])
  if (hasError)
    return (
      <div className="p-8" role="alert">
        {t.error}
        <button
          type="button"
          className="mx-3 cursor-pointer text-primary underline"
          onClick={() => setAttempt((value) => value + 1)}
        >
          {t.retry}
        </button>
      </div>
    )
  if (!data) return <PageLoader />
  return (
    <>
      <DashboardContent data={data} />
      {showActiveEventNotice && data.event && <ActiveEventNotice />}
    </>
  )
}
