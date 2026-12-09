'use client'

import { useEffect, useState } from 'react'
import { TutorialCard } from '@/components/marketing/tutorial-card'
import { TUTORIAL_VIDEOS } from '@/components/marketing/tutorial-videos'
import { ContactForm } from '@/components/marketing/contact-form'
import { useShellPage } from '@/components/shell/shell-page-context'
import { GuestAddDrawer } from '@/components/guests/guest-add-drawer'
import { useGuestAddition } from '@/components/guests/use-guest-addition'
import { useAuth } from '@/services/auth/use-auth'
import { AuthStatus } from '@/services/auth/auth-state'
import { loadGuestList } from '@/services/guests/guest-list-service'
import type { EventRow } from '@/services/events/event-row'
import { he } from '@/i18n/he'
import './cabinet-support.css'

function CabinetSupportPage({
  title,
  children,
}: {
  title: string
  children: React.ReactNode
}): React.JSX.Element {
  const auth = useAuth()
  const userId = auth.status === AuthStatus.SignedIn ? auth.user?.id : undefined
  const [event, setEvent] = useState<EventRow | null>(null)
  const addition = useGuestAddition(event?.id ?? null, () => {})
  useEffect(() => {
    let active = true
    setEvent(null)
    if (userId)
      void loadGuestList(userId)
        .then((result) => {
          if (active && result.ok) setEvent(result.data.event)
        })
        .catch(() => {})
    return () => {
      active = false
    }
  }, [userId])
  useShellPage({
    title,
    isDashboard: true,
    remainingSends: event
      ? Math.max(0, (event.allowed_guests ?? 0) - event.messages_sent_count)
      : 0,
    onAddGuest: event ? addition.setMethod : undefined,
  })
  return (
    <>
      {children}
      <GuestAddDrawer controller={addition} />
    </>
  )
}

export function CabinetGuidesPage(): React.JSX.Element {
  return (
    <CabinetSupportPage title={he.header.nav.guides}>
      <section
        aria-label={he.header.nav.guides}
        dir="rtl"
        className="px-[15px] pt-[15px] md:px-10 md:pt-[42px]"
      >
        <div className="cabinet-guides-grid">
          {TUTORIAL_VIDEOS.map((video, index) => (
            <TutorialCard
              key={video.id}
              title={video.title}
              videoId={video.id}
              index={index}
              variant="cabinet"
            />
          ))}
        </div>
      </section>
    </CabinetSupportPage>
  )
}

export function CabinetHelpPage(): React.JSX.Element {
  return (
    <CabinetSupportPage title={he.pages.help}>
      <section
        aria-label={he.pages.help}
        dir="rtl"
        className="mx-auto w-full px-[15px] pt-[65px] md:max-w-[480px] md:translate-x-[37.5px] md:px-0 md:pt-[112px]"
      >
        <ContactForm variant="cabinet" />
      </section>
    </CabinetSupportPage>
  )
}
