'use client'

import { useEffect, useMemo, useRef, useState, type RefObject } from 'react'
import { useToast } from '@/hooks/use-toast'
import { he } from '@/i18n/he'
import { removeEventGuest } from '@/services/guests/guest-creation-service'
import type { GuestRow } from '@/services/guests/guest-row'

export interface GuestDeletionController {
  guest: GuestRow | null
  isDeleting: boolean
  deletingIds: Set<string>
  returnFocusRef: RefObject<HTMLElement | null>
  requestDeletion: (guest: GuestRow) => void
  onOpenChange: (open: boolean) => void
  confirmDeletion: () => Promise<void>
}

export function useGuestDeletion(onDeleted: (guestId: string) => void): GuestDeletionController {
  const [guest, setGuest] = useState<GuestRow | null>(null)
  const [isDeleting, setIsDeleting] = useState(false)
  const pending = useRef(false)
  const isMounted = useRef(true)
  const returnFocusRef = useRef<HTMLElement | null>(null)
  const toast = useToast()
  useEffect(() => {
    isMounted.current = true
    return () => {
      isMounted.current = false
    }
  }, [])
  const deletingIds = useMemo(
    () => new Set(isDeleting && guest ? [guest.id] : []),
    [isDeleting, guest],
  )

  const requestDeletion = (next: GuestRow): void => {
    if (pending.current) return
    returnFocusRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null
    setGuest(next)
  }
  const onOpenChange = (open: boolean): void => {
    if (!open && !pending.current) setGuest(null)
  }
  const confirmDeletion = async (): Promise<void> => {
    if (!guest || pending.current) return
    pending.current = true
    setIsDeleting(true)
    try {
      const result = await removeEventGuest(guest.id)
      if (!isMounted.current) return
      if (!result.ok) {
        toast.error(he.guestCreation.removeError)
        return
      }
      onDeleted(guest.id)
      setGuest(null)
      toast.success(he.guestCreation.removeSuccess)
    } catch {
      if (isMounted.current) toast.error(he.guestCreation.removeError)
    } finally {
      pending.current = false
      if (isMounted.current) setIsDeleting(false)
    }
  }
  return {
    guest,
    isDeleting,
    deletingIds,
    returnFocusRef,
    requestDeletion,
    onOpenChange,
    confirmDeletion,
  }
}
