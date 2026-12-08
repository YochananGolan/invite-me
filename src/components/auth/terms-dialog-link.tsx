'use client'

import { useRef, useState, type ReactNode } from 'react'
import { RegistrationTermsDialog } from './registration-terms-dialog'

interface TermsDialogLinkProps {
  children: ReactNode
  className?: string
}

export function TermsDialogLink({ children, className }: TermsDialogLinkProps): React.JSX.Element {
  const [isOpen, setIsOpen] = useState(false)
  const triggerRef = useRef<HTMLButtonElement>(null)
  return (
    <>
      <button type="button" ref={triggerRef} className={className} onClick={() => setIsOpen(true)}>
        {children}
      </button>
      <RegistrationTermsDialog open={isOpen} onOpenChange={setIsOpen} triggerRef={triggerRef} />
    </>
  )
}
