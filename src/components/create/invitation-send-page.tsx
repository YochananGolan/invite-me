'use client'

import Image from 'next/image'
import { useRouter, useSearchParams } from 'next/navigation'
import { useEffect, useState } from 'react'

import { StepFourShell } from './step-four-shell'
import { LocalProviderMockNotice } from './local-provider-mock-notice'
import { he } from '@/i18n/he'
import { getSavedEvent } from '@/services/events/event-save-service'
import { finalizeSentEvent } from '@/services/events/dashboard-service'
import type { EventRow } from '@/services/events/event-row'
import { listEventGuests } from '@/services/guests/guest-creation-service'
import type { GuestRow } from '@/services/guests/guest-row'
import { messagingService } from '@/services/messaging/messaging-service'
import { useProviderTestModes } from '@/components/development/provider-test-mode-context'
import { hasPaidPackage } from '@/services/payment/checkout-service'
import { getGuestBaseUrl } from '@/lib/api'

const t = he.invitationSending

export function InvitationSendPage(): React.JSX.Element {
  const isPaymentTesting = useProviderTestModes().payment
  const router = useRouter()
  const search = useSearchParams()
  const eventId = search?.get('eventId') ?? null
  const [event, setEvent] = useState<EventRow | null>(null)
  const [guests, setGuests] = useState<GuestRow[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [isSending, setIsSending] = useState(false)
  const [isSent, setIsSent] = useState(false)
  const [canRetryFinish, setCanRetryFinish] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!eventId) {
      setError(t.paidRequired)
      setIsLoading(false)
      return
    }
    let live = true
    const load = async (): Promise<void> => {
      const [saved, listed] = await Promise.all([getSavedEvent(eventId), listEventGuests(eventId)])
      if (!live) return
      if (!saved.ok || !saved.data || !hasPaidPackage(saved.data, isPaymentTesting)) {
        router.replace(`/create/packages?eventId=${encodeURIComponent(eventId)}`)
        return
      }
      if (!listed.ok) setError(t.sendError)
      else {
        setGuests(listed.data)
        // A reload after delivery must allow finalization without resending.
        const hasHandledAllGuests =
          listed.data.length > 0 &&
          listed.data.every(
            (guest) =>
              guest.invitation_channel === 'sms' || guest.invitation_channel === 'whatsapp',
          )
        setIsSent(hasHandledAllGuests)
        setCanRetryFinish(hasHandledAllGuests)
      }
      setEvent(saved.data)
      setIsLoading(false)
    }
    void load()
    return () => {
      live = false
    }
  }, [eventId, router, isPaymentTesting])

  const finish = async (): Promise<void> => {
    if (!eventId || !event) return
    setCanRetryFinish(false)
    setError('')
    try {
      const saved = await finalizeSentEvent(event)
      if (!saved.ok) {
        setCanRetryFinish(true)
        setError(t.finalizeError)
        return
      }
      router.replace('/dashboard')
    } catch {
      setCanRetryFinish(true)
      setError(t.finalizeError)
    }
  }

  const handleSendFailure = async (): Promise<void> => {
    if (!eventId) return
    // Earlier recipients may already be queued. Retain their channel marks on retry.
    const latest = await listEventGuests(eventId)
    if (latest.ok) setGuests(latest.data)
    setError(t.sendError)
  }

  const sendWhatsApp = async (): Promise<void> => {
    if (!eventId || isSending) return
    const pending = guests.filter((guest) => guest.invitation_channel !== 'whatsapp')
    if (pending.length === 0) {
      setError(t.noGuests)
      return
    }
    setIsSending(true)
    setError('')
    try {
      const result = await messagingService.sendWhatsAppEventInvite({
        eventId,
        guestIds: pending.map((guest) => guest.id),
      })
      if (!result.ok) {
        await handleSendFailure()
        return
      }
      // A handled API response completes the wizard, including zero/partial sends.
      // Delivery results and message counters remain exactly as recorded by the backend.
      setIsSent(true)
      await finish()
    } catch {
      setError(t.sendError)
    } finally {
      setIsSending(false)
    }
  }

  const sendSms = async (): Promise<void> => {
    if (!eventId || isSending) return
    const pending = guests.filter((guest) => guest.invitation_channel !== 'sms' && guest.phone)
    if (pending.length === 0) {
      setError(t.noGuests)
      return
    }
    setIsSending(true)
    setError('')
    try {
      for (const guest of pending) {
        const message = `${t.smsBody} ${getGuestBaseUrl()}/${eventId}/${guest.id}`
        const result = await messagingService.sendSms({
          eventId,
          guests: [
            {
              id: guest.id,
              phone: guest.phone ?? '',
              first_name: guest.first_name ?? '',
              last_name: guest.last_name ?? '',
            },
          ],
          message,
        })
        if (!result.ok) {
          await handleSendFailure()
          return
        }
      }
      setIsSent(true)
      await finish()
    } catch {
      setError(t.sendError)
    } finally {
      setIsSending(false)
    }
  }

  return (
    <StepFourShell title={t.sendTitle}>
      <LocalProviderMockNotice />
      {isLoading ? (
        <p role="status" className="py-12 text-center">
          {t.loading}
        </p>
      ) : (
        <section className="mx-auto mt-8 flex max-w-[542px] flex-col items-center pb-12 md:mt-[108px]">
          <div className="relative aspect-[530/293] w-full max-w-[530px] overflow-hidden rounded-tl-[50px] rounded-br-[50px] bg-neutral-200">
            <Image
              src="/guests/send-photo.png"
              alt=""
              fill
              className="object-cover object-top"
              sizes="(max-width: 562px) calc(100vw - 32px), 530px"
            />
          </div>
          <div className="mt-5 flex w-full flex-col items-center justify-center gap-4 sm:flex-row-reverse md:mt-[43px] md:gap-10">
            <button
              type="button"
              disabled={isSending || isSent || guests.length === 0}
              onClick={() => void sendWhatsApp()}
              className="w-[251px] max-w-full cursor-pointer rounded-[25px] border border-primary px-0.5 py-2 text-[18px] leading-[25px] text-primary disabled:cursor-not-allowed disabled:opacity-50"
            >
              {t.sendWhatsApp}
            </button>
            <button
              type="button"
              disabled={isSending || isSent || guests.length === 0}
              onClick={() => void sendSms()}
              className="w-[251px] max-w-full cursor-pointer rounded-[25px] border border-primary px-0.5 py-2 text-[18px] leading-[25px] text-primary disabled:cursor-not-allowed disabled:opacity-50"
            >
              {t.sendSms}
            </button>
          </div>
          {isSending && (
            <p role="status" className="mt-4">
              {t.sending}
            </p>
          )}
          {isSent && canRetryFinish && !isSending && (
            <button
              type="button"
              disabled={isSending}
              onClick={() => void finish()}
              className="mt-4 cursor-pointer rounded-full border border-primary px-6 py-2 text-primary disabled:cursor-not-allowed disabled:opacity-50"
            >
              {t.retryFinish}
            </button>
          )}
        </section>
      )}
      {error && (
        <p role="alert" className="text-center text-danger">
          {error}
        </p>
      )}
    </StepFourShell>
  )
}
