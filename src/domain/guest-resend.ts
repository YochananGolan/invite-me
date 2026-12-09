export const MAX_RESEND_GUESTS = 100
export const RESEND_BATCH_SIZE = 10
export const ADDON_MESSAGES = 100
export const ADDON_PRICE = 99
export const MAX_ADDON_QUANTITY = 100

export function remainingMessages(event: {
  allowed_guests: number | null
  messages_sent_count: number
}): number {
  return Math.max(0, (event.allowed_guests ?? 0) - event.messages_sent_count)
}

export function requiredAddonQuantity(selected: number, remaining: number): number {
  return Math.max(1, Math.ceil(Math.max(0, selected - remaining) / ADDON_MESSAGES))
}
