import dayjs, { type Dayjs } from 'dayjs'

const MINUTES_PER_DAY = 24 * 60
export const TIME_OPTION_INTERVAL_MINUTES = 15

export interface TimeOption {
  label: string
  value: string
}

export const TIME_OPTIONS: TimeOption[] = Array.from(
  { length: MINUTES_PER_DAY / TIME_OPTION_INTERVAL_MINUTES },
  (_, index) => {
    const value = dayjs('2000-01-01T00:00:00')
      .add(index * TIME_OPTION_INTERVAL_MINUTES, 'minute')
      .format('HH:mm')

    return { label: value, value }
  },
)

/**
 * Returns event times that are still available for the selected date.
 * A future date keeps the full 15-minute schedule; today excludes slots that
 * have already passed in the user's local timezone.
 */
export function getAvailableTimeOptions(date: string, now: Dayjs = dayjs()): TimeOption[] {
  if (!date || !dayjs(date).isSame(now, 'day')) return TIME_OPTIONS

  return TIME_OPTIONS.filter((option) => !dayjs(`${date}T${option.value}`).isBefore(now))
}

export function isTimeOptionAvailable(date: string, value: string, now: Dayjs = dayjs()): boolean {
  return getAvailableTimeOptions(date, now).some((option) => option.value === value)
}
