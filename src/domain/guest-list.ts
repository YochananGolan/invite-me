import { getGuestStatusBucket } from './rsvpLabels'
import type { GuestRow } from '@/services/guests/guest-row'
import type { RsvpStatus } from '@/services/shared/contract-constants'

export type GuestFilter = 'all' | RsvpStatus | 'vegetarian' | 'glatt' | 'celiac' | 'allergy'

export const GUEST_REPORT_FILTERS = [
  'approved',
  'pending',
  'rejected',
  'available',
  'vegetarian',
  'glatt',
  'celiac',
  'allergy',
] as const

export function isGuestFilter(value: unknown): value is GuestFilter {
  return (
    value === 'all' ||
    GUEST_REPORT_FILTERS.some((filter) => filter !== 'available' && filter === value)
  )
}

function matchesGuestFilter(guest: GuestRow, filter: GuestFilter): boolean {
  switch (filter) {
    case 'all':
      return true
    case 'vegetarian':
      return (guest.veg_adults ?? 0) + (guest.veg_children ?? 0) > 0
    case 'glatt':
      return (guest.glatt_adults ?? 0) + (guest.glatt_children ?? 0) > 0
    case 'celiac':
      return (guest.celiac_adults ?? 0) + (guest.celiac_children ?? 0) > 0
    case 'allergy':
      return (
        (guest.allergy_adults ?? 0) + (guest.allergy_children ?? 0) > 0 ||
        Boolean(guest.allergy_note?.trim())
      )
    default:
      return getGuestStatusBucket(guest.status) === filter
  }
}

export function guestName(guest: GuestRow): string {
  return [guest.first_name, guest.last_name].filter(Boolean).join(' ')
}

/** Numeric table order, then Hebrew names; unassigned tables stay last. */
export function filterGuestList(
  guests: GuestRow[],
  filter: GuestFilter,
  query: string,
): GuestRow[] {
  const search = query.trim().toLocaleLowerCase('he')
  const phoneSearch = /^[\d\s+()-]+$/.test(search) ? search.replace(/\D/g, '') : ''
  return guests
    .filter((guest) => {
      if (!matchesGuestFilter(guest, filter)) return false
      return (
        !search ||
        guestName(guest).toLocaleLowerCase('he').includes(search) ||
        Boolean(phoneSearch && (guest.phone ?? '').replace(/\D/g, '').includes(phoneSearch))
      )
    })
    .sort((a, b) => {
      const left = a.table_number?.trim() ?? ''
      const right = b.table_number?.trim() ?? ''
      if (!left && right) return 1
      if (left && !right) return -1
      return (
        left.localeCompare(right, 'he', { numeric: true }) ||
        guestName(a).localeCompare(guestName(b), 'he')
      )
    })
}

export function guestMeals(guest: GuestRow): number[] {
  return [
    (guest.veg_adults ?? 0) + (guest.veg_children ?? 0),
    (guest.glatt_adults ?? 0) + (guest.glatt_children ?? 0),
    (guest.celiac_adults ?? 0) + (guest.celiac_children ?? 0),
    (guest.allergy_adults ?? 0) + (guest.allergy_children ?? 0),
  ]
}
