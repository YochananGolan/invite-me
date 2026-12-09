/**
 * Canonical event types.
 *
 * These are the legacy DB `event_type` values and MUST stay stable for data
 * compatibility — stored events reference these exact Hebrew strings.
 * Source: legacy `components/StepButtons.js` (`eventTypes` array).
 */
export const EVENT_TYPES = [
  'חתונה',
  'חינה',
  'מסיבת אירוסין',
  'בר מצווה',
  'בת מצווה',
  'ברית',
  'בריתה',
  'יום הולדת',
  'אירוע עסקי',
  'הפרשת חלה',
] as const

export type EventType = (typeof EVENT_TYPES)[number]

export function isEventType(value: unknown): value is EventType {
  return typeof value === 'string' && (EVENT_TYPES as readonly string[]).includes(value)
}

/**
 * Figma 2x5 display order for the event-type grid (row1 then row2). This is a
 * presentation-only permutation of EVENT_TYPES — the stored values stay the
 * canonical EVENT_TYPES above.
 */
export const EVENT_TYPE_GRID_ORDER = [
  'בת מצווה',
  'בר מצווה',
  'מסיבת אירוסין',
  'חינה',
  'חתונה',
  'הפרשת חלה',
  'אירוע עסקי',
  'יום הולדת',
  'בריתה',
  'ברית',
] as const satisfies readonly EventType[]
