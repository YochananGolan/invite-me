'use client'

import Image from 'next/image'

import { EVENT_TYPE_GRID_ORDER, type EventType } from '@/domain/event-types'
import { he } from '@/i18n/he'

/**
 * EventTypeGrid — the 2x5 grid of selectable event types (Figma file
 * cVa2UIEga92Q2Y3lV2oX8f, desktop node 754-10437, mobile node 791-781).
 *
 * Renders EVENT_TYPE_GRID_ORDER (the Figma display permutation) as round PHOTO
 * cards: a gray #eeecec tile shaped like a circle with a square top-right corner
 * (rounded-bl/br/tl only, per Figma 754-10439), the real event photo filling it,
 * and a bottom black gradient strip carrying the white label. Each card is a
 * real <button type="button"> so it is keyboard-activatable (Enter/Space) and
 * its accessible name is the event-type label (the image is decorative).
 * Clicking fires onSelect with the canonical legacy event_type value.
 *
 * Card photos are the real exported Figma assets (/landing/category-<index>.webp,
 * index by EVENT_TYPE_GRID_ORDER). A SINGLE <ul> of 10 <button> cards is kept so
 * the a11y/keyboard contract and tests stay valid; desktop shows 5 columns,
 * mobile 2 columns, with 3/4-column layouts between them. Section aria-label
 * comes from he.eventGrid; card labels come
 * from the EVENT_TYPES const, not the i18n dictionary.
 */
interface EventTypeGridProps {
  onSelect: (eventType: EventType) => void
}

// EVENT_TYPE_GRID_ORDER lists Figma rows from physical left to right. CSS Grid
// starts at the RTL right edge, so reverse each row at every viewport width.
const RTL_CARD_ORDER = [
  'order-5',
  'order-4',
  'order-3',
  'order-2',
  'order-1',
  'order-10',
  'order-9',
  'order-8',
  'order-7',
  'order-6',
] as const

export function EventTypeGrid({ onSelect }: EventTypeGridProps) {
  return (
    <section
      id="event-types"
      className="page-container pb-0 pt-[20px] md:pt-[28px] min-[1200px]:pt-[50px]"
      aria-label={he.eventGrid.ariaLabel}
    >
      <ul className="grid grid-cols-2 gap-x-[clamp(12px,2.21vw,42.5px)] gap-y-[12px] min-[600px]:grid-cols-3 min-[900px]:grid-cols-4 min-[1200px]:grid-cols-5 min-[1200px]:gap-y-[40px]">
        {EVENT_TYPE_GRID_ORDER.map((eventType, index) => (
          <li key={eventType} className={`min-w-0 w-full ${RTL_CARD_ORDER[index]}`}>
            <button
              type="button"
              onClick={() => onSelect(eventType)}
              className="group relative block aspect-square w-full cursor-pointer overflow-hidden rounded-bl-[53%] rounded-br-[53%] rounded-tl-[53%] bg-neutral-200 transition-[box-shadow] duration-300 ease-out hover:shadow-[0_16px_32px_rgb(0_0_0/0.22)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
            >
              {/* Decorative: the visible label already names the button, so an
                  alt here would double the accessible name. */}
              <Image
                src={`/landing/category-${index}.webp`}
                alt=""
                fill
                sizes="(min-width: 1200px) 280px, (min-width: 900px) 25vw, (min-width: 600px) 33vw, 50vw"
                className="object-cover transition-transform duration-300 ease-out group-hover:scale-[1.06]"
              />
              {/* Bottom black gradient strip with the centered white label
                  (Figma 754-10441: from transparent to black, ~130px tall). */}
              <span className="absolute inset-x-0 bottom-0 flex h-[46%] items-center justify-center bg-gradient-to-b from-transparent to-black">
                <span className="text-[clamp(14px,1.35vw,20px)] font-medium text-white">
                  {eventType}
                </span>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}
