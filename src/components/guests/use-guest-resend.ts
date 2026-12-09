'use client'
import { useCallback, useEffect, useRef, useState } from 'react'
import type { EventRow } from '@/services/events/event-row'
import type { GuestRow } from '@/services/guests/guest-row'
import { getSavedEvent } from '@/services/events/event-save-service'
import { resendEventGuests } from '@/services/guests/guest-resend-service'
import { checkoutService, type CheckoutSession } from '@/services/payment/checkout-service'
import { remainingMessages, requiredAddonQuantity, RESEND_BATCH_SIZE } from '@/domain/guest-resend'
import type { CheckoutMode } from '@/domain/checkout-mode'
import { he } from '@/i18n/he'

const t = he.guestResend
export interface GuestResendController {
  remaining: number
  isBusy: boolean
  isBuying: boolean
  isQuotaOpen: boolean
  quantity: number
  setQuantity: (quantity: number) => void
  session: CheckoutSession | null
  message: string
  send: () => Promise<void>
  buy: (mode: CheckoutMode) => Promise<void>
  close: () => void
  paymentSucceeded: () => Promise<void>
  paymentFailed: () => void
}
export function useGuestResend(
  event: EventRow | null,
  selected: GuestRow[],
  onHandled: (ids: string[]) => void,
  fallbackChannel: 'sms' | 'whatsapp' = 'whatsapp',
): GuestResendController {
  const [remaining, setRemaining] = useState(event ? remainingMessages(event) : 0)
  const [isBusy, setIsBusy] = useState(false),
    [isBuying, setIsBuying] = useState(false)
  const [isQuotaOpen, setIsQuotaOpen] = useState(false),
    [quantity, setQuantity] = useState(1)
  const [session, setSession] = useState<CheckoutSession | null>(null),
    [message, setMessage] = useState('')
  const live = useRef(true),
    pending = useRef(false),
    buying = useRef(false)
  const paymentGeneration = useRef(0)
  useEffect(() => {
    live.current = true
    return () => {
      live.current = false
    }
  }, [])
  const refresh = useCallback(async (): Promise<number | null> => {
    if (!event) return null
    const result = await getSavedEvent(event.id)
    if (!result.ok || !result.data) return null
    const balance = remainingMessages(result.data)
    if (live.current) setRemaining(balance)
    return balance
  }, [event])
  const paymentSucceeded = async (): Promise<void> => {
    const generation = paymentGeneration.current
    await refresh()
    if (live.current && generation === paymentGeneration.current) {
      setSession(null)
      setIsQuotaOpen(false)
      setMessage(t.paid)
    }
  }
  const paymentFailed = (): void => {
    setSession(null)
    setMessage(t.paymentUnavailable)
  }
  useEffect(() => {
    const focus = (): void => {
      void refresh()
    }
    window.addEventListener('focus', focus)
    return () => window.removeEventListener('focus', focus)
  }, [refresh])
  const openQuota = (balance: number, count: number): void => {
    setRemaining(balance)
    setQuantity(requiredAddonQuantity(count, balance))
    setIsQuotaOpen(true)
  }
  const send = async (): Promise<void> => {
    if (!event || pending.current || buying.current || selected.length === 0) return
    pending.current = true
    setIsBusy(true)
    setMessage('')
    const snapshot = [...selected]
    let sent = 0,
      failed = 0
    try {
      const balance = await refresh()
      if (!live.current) return
      if (balance === null) {
        setMessage(t.error)
        return
      }
      if (snapshot.length > balance) {
        openQuota(balance, snapshot.length)
        return
      }
      // Small sequential batches fit server runtime; each has a durable operation id.
      for (let offset = 0; offset < snapshot.length; offset += RESEND_BATCH_SIZE) {
        const ids = snapshot.slice(offset, offset + RESEND_BATCH_SIZE).map((g) => g.id)
        const result = await resendEventGuests(event.id, ids, crypto.randomUUID(), fallbackChannel)
        if (!live.current) return
        if (!result.ok) {
          if (result.error.code === 'MESSAGE_QUOTA_EXCEEDED') {
            const current = await refresh()
            if (live.current && current !== null)
              openQuota(current, snapshot.length - offset + failed)
          } else if (
            result.error.status &&
            result.error.status < 500 &&
            result.error.code !== 'PREVIOUS_SEND_UNCERTAIN'
          )
            setMessage(t.error)
          else {
            setMessage(t.uncertain)
            onHandled(ids)
            await refresh()
          }
          return
        }
        setRemaining(result.data.remaining)
        onHandled([...result.data.sentIds, ...result.data.unknownIds])
        sent += result.data.sent
        failed += result.data.failed
        if (result.data.unknown || result.data.state === 'processing') {
          setMessage(t.uncertain)
          return
        }
      }
      setMessage(t.result.replace('{sent}', String(sent)).replace('{failed}', String(failed)))
    } catch {
      if (live.current) setMessage(t.uncertain)
    } finally {
      pending.current = false
      if (live.current) setIsBusy(false)
    }
  }
  const buy = async (mode: CheckoutMode): Promise<void> => {
    if (!event || buying.current || pending.current) return
    buying.current = true
    paymentGeneration.current += 1
    setIsBuying(true)
    setMessage('')
    try {
      const result = await checkoutService.startAddon(event.id, quantity, mode)
      if (!live.current) return
      if (!result.ok) {
        setMessage(t.paymentUnavailable)
        return
      }
      if ('mode' in result.data) {
        await refresh()
        if (live.current) {
          setIsQuotaOpen(false)
          setMessage(t.paid)
        }
      } else {
        setSession(result.data)
        setMessage(t.pending)
      }
    } catch {
      if (live.current) setMessage(t.paymentUnavailable)
    } finally {
      buying.current = false
      if (live.current) setIsBuying(false)
    }
  }
  const close = (): void => {
    if (buying.current) return
    paymentGeneration.current += 1
    setSession(null)
    setIsQuotaOpen(false)
    void refresh()
  }
  return {
    remaining,
    isBusy,
    isBuying,
    isQuotaOpen,
    quantity,
    setQuantity,
    session,
    message,
    send,
    buy,
    close,
    paymentSucceeded,
    paymentFailed,
  }
}
