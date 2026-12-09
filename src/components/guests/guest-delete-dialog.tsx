'use client'

import { useRef } from 'react'
import { Dialog } from '@/components/base/dialog'
import { Button } from '@/components/base/button'
import { guestName } from '@/domain/guest-list'
import { he } from '@/i18n/he'
import type { GuestDeletionController } from './use-guest-deletion'

export function GuestDeleteDialog({
  controller,
}: {
  controller: GuestDeletionController
}): React.JSX.Element {
  const cancelRef = useRef<HTMLButtonElement | null>(null)
  return (
    <Dialog
      open={controller.guest !== null}
      onOpenChange={controller.onOpenChange}
      variant="confirmation"
      title={he.guestDeletion.title}
      description={controller.guest ? guestName(controller.guest) : ''}
      initialFocusRef={cancelRef}
      returnFocusRef={controller.returnFocusRef}
    >
      <div
        className="grid grid-cols-2 gap-6 sm:gap-[52px]"
        dir="ltr"
        aria-busy={controller.isDeleting}
      >
        <Button
          ref={cancelRef}
          className="h-[42px] px-0 py-0"
          isDisabled={controller.isDeleting}
          onClick={() => controller.onOpenChange(false)}
        >
          {he.guestDeletion.cancel}
        </Button>
        <Button
          variant="outline"
          className="h-[42px] px-0 py-0"
          isDisabled={controller.isDeleting}
          onClick={() => void controller.confirmDeletion()}
        >
          {he.guestDeletion.confirm}
        </Button>
      </div>
    </Dialog>
  )
}
