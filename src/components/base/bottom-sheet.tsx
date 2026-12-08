'use client'

import * as React from 'react'
import * as DialogPrimitive from '@radix-ui/react-dialog'

import { cn } from '@/lib/utils'

/**
 * BottomSheet — a panel that rises from the bottom edge over a dimmed page,
 * built on the Radix Dialog primitive (focus trap, Esc, scroll lock and ARIA
 * come from the primitive). Used by the mobile auth OTP / full-name steps
 * (Figma 817-109336 / 821-111349), where those steps are presented as a
 * bottom-sheet over the dimmed mobile shell.
 *
 * It is a sibling of `Drawer` (side panel) and `Dialog` (centered modal): same
 * primitive, different motion/placement. The overlay is `bg-black/30` to match
 * the auth backdrop in the Figma frames. A grab handle sits at the top and the
 * top corners are rounded.
 *
 * The visible title is optional (`hideHeader`): the auth steps carry their own
 * red title in the body, so the sheet renders only an sr-only title for a11y.
 */
interface BottomSheetProps {
  open?: boolean
  onOpenChange?: (open: boolean) => void
  title: string
  description?: string
  closeLabel?: string
  /** Hide the visible header chrome; keep the sr-only title for a11y. */
  hideHeader?: boolean
  className?: string
  children?: React.ReactNode
}

export function BottomSheet({
  open = false,
  onOpenChange,
  title,
  description = '',
  closeLabel = 'Close',
  hideHeader = false,
  className,
  children,
}: BottomSheetProps): React.JSX.Element {
  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        {/* Auth backdrop: black at 30% per the Figma frames. */}
        <DialogPrimitive.Overlay className="fixed inset-0 z-40 bg-black/30" />

        <DialogPrimitive.Content
          onOpenAutoFocus={(event) => event.preventDefault()}
          className={cn(
            'fixed inset-x-0 bottom-0 z-50 flex max-h-[90vh] flex-col rounded-t-2xl bg-white shadow-section focus:outline-none',
            'data-[state=open]:animate-sheet-in data-[state=closed]:animate-sheet-out',
            className,
          )}
        >
          {/* Grab handle. */}
          <div className="flex justify-center pt-3" aria-hidden="true">
            <span className="h-1 w-10 rounded-full bg-neutral-300" />
          </div>

          {hideHeader ? (
            <DialogPrimitive.Title className="sr-only">{title}</DialogPrimitive.Title>
          ) : (
            <header className="flex items-start justify-between gap-4 px-6 pt-3 pb-2">
              <DialogPrimitive.Title className="flex-1 text-right text-lg font-bold text-primary">
                {title}
              </DialogPrimitive.Title>
              <DialogPrimitive.Close
                aria-label={closeLabel}
                className="shrink-0 cursor-pointer rounded text-neutral-600 transition-colors hover:text-neutral-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                <svg viewBox="0 0 24 24" fill="none" className="size-5" aria-hidden="true">
                  <path
                    d="M6 6L18 18M18 6L6 18"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                  />
                </svg>
              </DialogPrimitive.Close>
            </header>
          )}

          {description ? (
            <DialogPrimitive.Description className="sr-only">
              {description}
            </DialogPrimitive.Description>
          ) : null}

          <div className="overflow-y-auto px-6 pt-4 pb-8">{children}</div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  )
}
