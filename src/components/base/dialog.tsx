'use client'

import * as React from 'react'
import * as DialogPrimitive from '@radix-ui/react-dialog'
import { cn } from '@/lib/utils'

/**
 * Dialog — modal shell built on Radix (focus trap, Esc, scroll lock and ARIA
 * wiring come from the primitive). Recreated from base-dialog.vue.
 *
 * Based on the Figma event-details popup (file cVa2UIEga92Q2Y3lV2oX8f, desktop
 * node 812:18113, mobile 812:18197): white surface, right-aligned bold title
 * with a divider underneath, body content, and an actions row at the bottom.
 * Desktop and mobile differ only in body layout and width, so the shell is one
 * adaptive component and the body layout is left to the caller via children.
 *
 * The dimmed overlay has no Figma source; it is a deliberate, system-consistent
 * addition.
 */
interface DialogProps {
  open?: boolean
  onOpenChange?: (open: boolean) => void
  title: string
  description?: string
  closeLabel?: string
  children?: React.ReactNode
  /** Footer actions (e.g. cancel + submit); omitted when not provided. */
  footer?: React.ReactNode
  className?: string
  variant?: 'default' | 'confirmation'
  initialFocusRef?: React.RefObject<HTMLElement | null>
  returnFocusRef?: React.RefObject<HTMLElement | null>
}

export function Dialog({
  open = false,
  onOpenChange,
  title,
  description = '',
  closeLabel = 'Close',
  children,
  footer,
  className = '',
  variant = 'default',
  initialFocusRef,
  returnFocusRef,
}: DialogProps) {
  const isConfirmation = variant === 'confirmation'
  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay
          className={cn('fixed inset-0 z-40', isConfirmation ? 'bg-black/30' : 'bg-neutral-900/50')}
        />

        <DialogPrimitive.Content
          role={isConfirmation ? 'alertdialog' : 'dialog'}
          onOpenAutoFocus={(event) => {
            event.preventDefault()
            initialFocusRef?.current?.focus()
          }}
          onCloseAutoFocus={(event) => {
            if (returnFocusRef?.current?.isConnected) {
              event.preventDefault()
              returnFocusRef.current.focus()
            }
          }}
          className={cn(
            'fixed top-1/2 left-1/2 z-50 flex max-h-[90vh] -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden bg-white focus:outline-none',
            isConfirmation
              ? 'w-full gap-5 overflow-y-auto px-4 py-10'
              : 'w-[calc(100vw-2rem)] max-w-xl rounded-md shadow-section',
            className,
          )}
        >
          {/* Header: title on the right (RTL) + close button, divider below. */}
          {isConfirmation ? (
            <div className="flex flex-col items-center gap-[10px] text-center" dir="rtl">
              <DialogPrimitive.Title className="text-[20px] font-medium leading-[29px] text-danger">
                {title}
              </DialogPrimitive.Title>
              <DialogPrimitive.Description
                className="max-w-full break-words text-[20px] leading-[29px] text-black"
                dir="auto"
              >
                {description}
              </DialogPrimitive.Description>
            </div>
          ) : (
            <header className="flex items-start justify-between gap-4 border-b border-neutral-300 px-6 py-4">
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

          {/* Description is visually hidden but read by screen readers. */}
          {!isConfirmation && description ? (
            <DialogPrimitive.Description className="sr-only">
              {description}
            </DialogPrimitive.Description>
          ) : null}

          {/* Body: caller supplies the form or content. */}
          <div
            className={
              isConfirmation ? 'mx-auto w-full max-w-[302px]' : 'overflow-y-auto px-6 py-5'
            }
          >
            {children}
          </div>

          {/* Footer: caller supplies actions (e.g. cancel + submit). */}
          {footer ? (
            <footer className="flex justify-start gap-3 border-t border-neutral-300 px-6 py-4">
              {footer}
            </footer>
          ) : null}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  )
}
