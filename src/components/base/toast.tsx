'use client'

import * as ToastPrimitive from '@radix-ui/react-toast'

import { cn } from '@/lib/utils'
import type { ToastItem, ToastStatus } from '@/hooks/use-toast'

/**
 * Toast — a single notification (recreated from base-toast.vue). No Figma
 * source; styled from the system tokens (status color accent + section shadow).
 * Rendered by <Toaster />.
 */
interface ToastProps {
  toast: ToastItem
  onDismiss: () => void
  closeLabel?: string
}

// Right border + icon color carry the status (RTL: the accent sits on the right).
const accentBorderClass: Record<ToastStatus, string> = {
  success: 'border-success',
  error: 'border-error',
  info: 'border-primary',
}

const accentTextClass: Record<ToastStatus, string> = {
  success: 'text-success',
  error: 'text-error',
  info: 'text-primary',
}

export function Toast({ toast, onDismiss, closeLabel = 'Close' }: ToastProps) {
  return (
    <ToastPrimitive.Root
      duration={toast.duration}
      onOpenChange={(open) => {
        if (!open) onDismiss()
      }}
      className={cn(
        'flex items-start gap-3 overflow-hidden rounded-md border-r-4 bg-white p-4 shadow-section data-[state=open]:animate-toast-in data-[state=closed]:animate-toast-out data-[swipe=end]:animate-toast-out',
        accentBorderClass[toast.status],
      )}
    >
      {/* Status icon, colored by status. */}
      <span className={cn('mt-0.5 shrink-0', accentTextClass[toast.status])}>
        <svg viewBox="0 0 20 20" fill="currentColor" className="size-5" aria-hidden="true">
          {toast.status === 'success' ? (
            <path d="M10 2a8 8 0 100 16 8 8 0 000-16zm3.7 6.3l-4.2 4.2a1 1 0 01-1.4 0L6 10.7a1 1 0 011.4-1.4l1.4 1.4 3.5-3.5a1 1 0 011.4 1.4z" />
          ) : toast.status === 'error' ? (
            <path d="M10 2a8 8 0 100 16 8 8 0 000-16zm1 11H9v-2h2v2zm0-4H9V6h2v3z" />
          ) : (
            <path d="M10 2a8 8 0 100 16 8 8 0 000-16zm1 12H9V9h2v5zm0-7H9V5h2v2z" />
          )}
        </svg>
      </span>

      <div className="flex-1 text-right">
        {toast.title ? (
          <ToastPrimitive.Title className="text-base font-bold text-neutral-900">
            {toast.title}
          </ToastPrimitive.Title>
        ) : null}
        <ToastPrimitive.Description className="text-sm text-neutral-900">
          {toast.description}
        </ToastPrimitive.Description>
      </div>

      <ToastPrimitive.Close
        aria-label={closeLabel}
        className="shrink-0 cursor-pointer rounded text-neutral-600 transition-colors hover:text-neutral-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
      >
        <svg viewBox="0 0 24 24" fill="none" className="size-4" aria-hidden="true">
          <path
            d="M6 6L18 18M18 6L6 18"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
          />
        </svg>
      </ToastPrimitive.Close>
    </ToastPrimitive.Root>
  )
}
