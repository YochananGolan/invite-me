'use client'

import { cn } from '@/lib/utils'

/**
 * Spinner — minimal loading indicator (recreated from base-spinner.vue).
 *
 * Uses `currentColor` so it inherits the text color of its context (e.g. a
 * button), which keeps it consistent across variants without extra props. Size
 * is controlled by the caller via `className` (e.g. the Button passes size-4.5).
 */
interface SpinnerProps {
  /** Localized loading label; callers pass a translated string once i18n is wired up. */
  label?: string
  className?: string
}

export function Spinner({ label = 'Loading', className }: SpinnerProps) {
  return (
    <span
      role="status"
      aria-label={label}
      className={cn(
        'inline-block animate-spin rounded-full border-2 border-current border-t-transparent',
        className,
      )}
    />
  )
}
