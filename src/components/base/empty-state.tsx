'use client'

import * as React from 'react'

import { cn } from '@/lib/utils'

/**
 * EmptyState — placeholder for empty lists and error screens (recreated from
 * base-empty-state.vue).
 *
 * The empty variant follows the Figma empty screen (file
 * cVa2UIEga92Q2Y3lV2oX8f, node 819:110420): a centered icon, title, hint and a
 * row of actions.
 *
 * The error variant has no Figma source; it is a deliberate, system-consistent
 * reuse of the same layout with the error color token.
 */
type EmptyStateVariant = 'empty' | 'error'

interface EmptyStateProps {
  title: string
  description?: string
  variant?: EmptyStateVariant
  /** Overrides the default per-variant icon. */
  icon?: React.ReactNode
  /** Action buttons/links row. */
  actions?: React.ReactNode
}

export function EmptyState({
  title,
  description = '',
  variant = 'empty',
  icon,
  actions,
}: EmptyStateProps) {
  const iconColorClass = variant === 'error' ? 'text-error' : 'text-neutral-300'
  const titleColorClass = variant === 'error' ? 'text-error' : 'text-neutral-900'

  return (
    <div className="flex flex-col items-center gap-4 px-6 py-12 text-center">
      {/* Icon: caller override, else a default per variant. */}
      <span className={iconColorClass}>
        {icon ?? (
          <svg viewBox="0 0 48 48" fill="none" className="size-12" aria-hidden="true">
            {variant === 'error' ? (
              <>
                <circle cx="24" cy="24" r="21" stroke="currentColor" strokeWidth="2" />
                <path d="M24 14v14" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                <circle cx="24" cy="34" r="1.5" fill="currentColor" />
              </>
            ) : (
              <>
                <rect
                  x="8"
                  y="12"
                  width="32"
                  height="26"
                  rx="3"
                  stroke="currentColor"
                  strokeWidth="2"
                />
                <path d="M8 20h32" stroke="currentColor" strokeWidth="2" />
                <path d="M18 28h12" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              </>
            )}
          </svg>
        )}
      </span>

      <div className="flex flex-col gap-1">
        <h3 className={cn('text-lg font-bold', titleColorClass)}>{title}</h3>
        {description ? <p className="text-base text-neutral-600">{description}</p> : null}
      </div>

      {/* Actions: caller supplies buttons/links. */}
      {actions ? (
        <div className="mt-2 flex flex-wrap items-center justify-center gap-4">{actions}</div>
      ) : null}
    </div>
  )
}
