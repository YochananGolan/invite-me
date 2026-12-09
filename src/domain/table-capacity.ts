export const MAX_TABLE_GUESTS = 10

export function guestSeatCount(guest: {
  status: string | null
  adults: number | null
  children: number | null
}): number {
  return guest.status === 'rejected' ? 0 : Math.max(1, (guest.adults ?? 0) + (guest.children ?? 0))
}

export function validTableNumber(value: string): boolean {
  return /^[1-9]\d{0,5}$/.test(value)
}
