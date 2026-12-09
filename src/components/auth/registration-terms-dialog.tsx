'use client'

import * as Dialog from '@radix-ui/react-dialog'
import type { ReactNode, RefObject } from 'react'
import { he } from '@/i18n/he'
import terms from '@/i18n/terms-he.json'

interface RegistrationTermsDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  triggerRef: RefObject<HTMLButtonElement | null>
}

function linkedText(text: string): ReactNode {
  return text.split(/(gyapps1@gmail\.com|050-5304642)/g).map((part, index) => {
    const href =
      part === 'gyapps1@gmail.com'
        ? `mailto:${part}`
        : part === '050-5304642'
          ? 'tel:0505304642'
          : undefined
    return href ? (
      <a key={index} href={href} className="cursor-pointer underline">
        <bdi>{part}</bdi>
      </a>
    ) : (
      part
    )
  })
}

export function RegistrationTermsDialog({
  open,
  onOpenChange,
  triggerRef,
}: RegistrationTermsDialogProps) {
  const header = terms[0]
  if (!header) throw new Error('Missing registration terms content')
  const [title, ...details] = header.text.split('\n')

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[60] bg-black/30" />
        <Dialog.Content
          onCloseAutoFocus={(event) => {
            event.preventDefault()
            triggerRef.current?.focus()
          }}
          dir="rtl"
          aria-describedby={undefined}
          className="fixed top-0 left-1/2 z-[70] h-dvh w-full max-w-[660px] -translate-x-1/2 overflow-y-auto bg-white p-[30px] text-right font-[family-name:var(--font-assistant)] text-sm leading-normal text-black outline-none max-md:p-[15px]"
        >
          <header className="mb-[30px] flex items-start justify-between gap-4">
            <div>
              <Dialog.Title className="text-xl font-semibold">{title}</Dialog.Title>
              {'\n'}
              <div className="whitespace-pre-wrap">{linkedText(details.join('\n'))}</div>
            </div>
            <Dialog.Close
              aria-label={he.auth.screens.register.closeTerms}
              className="shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-primary"
            >
              {/* Exact close asset from Figma 1435:6225. */}
              <img src="/auth/terms-close.svg" alt="" className="-scale-y-100 rotate-180" />
            </Dialog.Close>
          </header>
          <img src="/auth/terms-divider.svg" alt="" className="mb-[30px] max-w-full" />
          <div className="flex flex-col gap-[15px]">
            {terms.slice(1).map(({ id, text }) =>
              /^\d+\.\s/.test(text) ? (
                <h3 key={id} className="mt-[15px] font-semibold first:mt-0">
                  {text}
                </h3>
              ) : (
                <p key={id} className="whitespace-pre-wrap">
                  {linkedText(text)}
                </p>
              ),
            )}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
