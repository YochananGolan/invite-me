'use client'

import * as React from 'react'
import * as DialogPrimitive from '@radix-ui/react-dialog'

import { cn } from '@/lib/utils'

/**
 * Drawer — side panel built on the Radix Dialog primitive (focus trap, Esc,
 * scroll lock and ARIA come from the primitive). Recreated from base-drawer.vue.
 *
 * Based on the Figma side panel (file cVa2UIEga92Q2Y3lV2oX8f, node 821:115744):
 * a full-height panel pinned to the right edge of the screen, a right-aligned
 * bold title, body content, and a footer action, over a light grey overlay.
 *
 * It is a separate component from Dialog because a drawer differs in
 * positioning, motion and UX intent from a centered modal.
 */
type DrawerSide = 'start' | 'end'

interface DrawerProps {
  open?: boolean
  onOpenChange?: (open: boolean) => void
  title: string
  description?: string
  side?: DrawerSide
  closeLabel?: string
  children?: React.ReactNode
  footer?: React.ReactNode
  className?: string
}

export function Drawer({
  open = false,
  onOpenChange,
  title,
  description = '',
  // 'end' pins the panel to the right edge (the Figma default); 'start' pins left.
  side = 'end',
  closeLabel = 'Close',
  children,
  footer,
  className,
}: DrawerProps) {
  // Pin to a physical edge and run the matching slide animation. `right` is used
  // as the default because the Figma panel sits on the right of the screen;
  // using a physical edge (not logical `end`) keeps it there regardless of text
  // direction, since inline-end would resolve to the left in RTL.
  const panelClasses =
    side === 'end'
      ? 'right-0 data-[state=open]:animate-drawer-in-end data-[state=closed]:animate-drawer-out-end'
      : 'left-0 data-[state=open]:animate-drawer-in-start data-[state=closed]:animate-drawer-out-start'

  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        {/* Light grey veil over the page behind the panel, per Figma. */}
        <DialogPrimitive.Overlay className="fixed inset-0 z-40 bg-neutral-900/20" />

        <DialogPrimitive.Content
          className={cn(
            'fixed inset-y-0 z-50 flex w-80 max-w-[calc(100vw-3rem)] flex-col bg-white shadow-section focus:outline-none',
            panelClasses,
            className,
          )}
        >
          {/* Header: title on the right (RTL) + close button. */}
          <header className="flex items-start justify-between gap-4 px-6 py-5">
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

          {description ? (
            <DialogPrimitive.Description className="sr-only">
              {description}
            </DialogPrimitive.Description>
          ) : null}

          {/* Body: caller content, scrolls when it overflows. */}
          <div className="flex-1 overflow-y-auto px-6 py-4">{children}</div>

          {/* Footer: caller actions (e.g. the "close" button in Figma). */}
          {footer ? <footer className="px-6 py-5">{footer}</footer> : null}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  )
}
