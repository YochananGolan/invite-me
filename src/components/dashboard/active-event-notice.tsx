'use client'

import * as Dialog from '@radix-ui/react-dialog'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { Button } from '@/components/base/button'
import { he } from '@/i18n/he'

/** One neutral acknowledgement after sign-in diverts an existing organizer. */
export function ActiveEventNotice(): React.JSX.Element {
  const [isOpen, setIsOpen] = useState(true)
  const router = useRouter()
  const close = (): void => {
    setIsOpen(false)
    router.replace('/dashboard', { scroll: false })
  }
  return (
    <Dialog.Root
      open={isOpen}
      onOpenChange={(open) => {
        if (!open) close()
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-neutral-900/40" />
        <Dialog.Content
          dir="rtl"
          className="fixed top-1/2 left-1/2 z-50 w-[calc(100vw-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 rounded-md bg-white p-6 text-center shadow-section focus:outline-none"
        >
          <Dialog.Title className="text-lg font-medium text-neutral-900">
            {he.activeEventNotice.title}
          </Dialog.Title>
          <Dialog.Description className="mt-3 text-sm text-neutral-600">
            {he.activeEventNotice.description}
          </Dialog.Description>
          <Button variant="outline" className="mx-auto mt-6 min-w-28" onClick={close}>
            {he.activeEventNotice.ok}
          </Button>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
