'use client'

import { useRouter, useSearchParams } from 'next/navigation'
import { useEffect, useState } from 'react'

import { CheckoutFrame } from '@/components/payment/checkout-frame'
import { Dialog } from '@/components/base/dialog'
import { StepFourShell } from './step-four-shell'
import { PackageSelectionContent } from './package-selection-content'
import { LocalProviderMockNotice } from './local-provider-mock-notice'
import { he } from '@/i18n/he'
import { getSavedEvent } from '@/services/events/event-save-service'
import { listEventGuests } from '@/services/guests/guest-creation-service'
import {
  checkoutService,
  hasPaidPackage,
  type CheckoutSession,
} from '@/services/payment/checkout-service'
import type { InvitationPlan } from '@/services/payment/plans'
import type { CheckoutMode } from '@/domain/checkout-mode'
import { useProviderTestModes } from '@/components/development/provider-test-mode-context'

const t = he.invitationSending

export function PackageSelectionPage(): React.JSX.Element {
  const router = useRouter()
  const search = useSearchParams()
  const eventId = search?.get('eventId') ?? null
  const [session, setSession] = useState<CheckoutSession | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [isStarting, setIsStarting] = useState(false)
  const [guestCount, setGuestCount] = useState(0)
  const [error, setError] = useState('')
  const isPaymentTesting = useProviderTestModes().payment

  useEffect(() => {
    if (!eventId) {
      setIsLoading(false)
      setError(t.paymentError)
      return
    }
    void Promise.all([getSavedEvent(eventId), listEventGuests(eventId)]).then(
      ([result, guests]) => {
        if (!result.ok || !result.data) setError(t.paymentError)
        else if (hasPaidPackage(result.data, isPaymentTesting))
          router.replace('/create/send?eventId=' + encodeURIComponent(eventId))
        if (guests.ok) setGuestCount(guests.data.length)
        setIsLoading(false)
      },
    )
  }, [eventId, router, isPaymentTesting])

  const choose = async (plan: InvitationPlan, paymentMode: CheckoutMode): Promise<void> => {
    if (!eventId || isStarting) return
    if (guestCount > plan.messages) {
      setError(t.planTooSmall)
      return
    }
    setError('')
    setIsStarting(true)
    const result = await checkoutService.start(eventId, plan.id, paymentMode)
    setIsStarting(false)
    if (!result.ok) {
      setError(t.paymentUnavailable)
      return
    }
    if ('mode' in result.data) {
      router.replace(`/create/send?eventId=${encodeURIComponent(eventId)}`)
      return
    }
    setSession(result.data)
  }

  return (
    <StepFourShell title={t.packagesTitle} contentClassName="pb-[76px] md:pb-6">
      <LocalProviderMockNotice hasPaymentChoice />
      {isLoading ? (
        <p role="status" className="py-12 text-center">
          {t.loading}
        </p>
      ) : (
        <PackageSelectionContent
          onChoose={eventId ? (plan, mode) => void choose(plan, mode) : undefined}
          isStarting={isStarting}
          guestCount={guestCount}
          isDisabled={!eventId}
          isTestSelectionEnabled={isPaymentTesting === true}
        />
      )}
      {error && !session && (
        <p role="alert" className="mx-auto mt-6 max-w-[700px] text-center text-danger">
          {error}
        </p>
      )}
      {session && (
        <Dialog
          open
          onOpenChange={(open) => {
            if (!open) setSession(null)
          }}
          title={t.paymentTitle}
          description={t.paymentTitle}
          closeLabel={he.guestCreation.close}
        >
          {error && (
            <p
              role="status"
              className={`text-center text-sm ${error === t.paymentPending ? 'text-neutral-600' : 'text-danger'}`}
            >
              {error}
            </p>
          )}
          <CheckoutFrame
            session={session}
            onSuccess={() =>
              router.replace('/create/send?eventId=' + encodeURIComponent(eventId ?? ''))
            }
            onFailure={() => {
              setSession(null)
              setError(t.paymentFailed)
            }}
          />
        </Dialog>
      )}
    </StepFourShell>
  )
}
