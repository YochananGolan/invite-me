'use client'

import { useRouter } from 'next/navigation'

import { EventTypeGrid } from './event-type-grid'
import type { EventType } from '@/domain/event-types'
import { ROUTES } from '@/components/shell/nav-items'

/**
 * EventTypeGridClient — thin client wrapper that keeps the home page a Server
 * Component. It wires the grid's onSelect to client-side navigation.
 *
 * The query carries the canonical legacy event_type value into the template
 * selection step, so the user's landing-page choice is preserved.
 */
export function EventTypeGridClient() {
  const router = useRouter()

  const handleSelect = (eventType: EventType) => {
    router.push(`${ROUTES.create}?type=${encodeURIComponent(eventType)}`)
  }

  return <EventTypeGrid onSelect={handleSelect} />
}
