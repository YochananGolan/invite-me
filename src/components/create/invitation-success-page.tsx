'use client'

import Image from 'next/image'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { useEffect, useState } from 'react'
import { AuthenticatedCreationShell } from './authenticated-creation-shell'
import { LocalProviderMockNotice } from './local-provider-mock-notice'
import { he } from '@/i18n/he'
import { getSavedEvent } from '@/services/events/event-save-service'
import { useProviderTestModes } from '@/components/development/provider-test-mode-context'
import { hasPaidPackage } from '@/services/payment/checkout-service'

const t = he.invitationSending
const SUCCESS_REDIRECT_DELAY_MS = 7_000

export function InvitationSuccessPage(): React.JSX.Element {
  const eventId = useSearchParams()?.get('eventId') ?? null
  const isPaymentTesting = useProviderTestModes().payment
  const router = useRouter()
  const [isVerified, setIsVerified] = useState(false)
  useEffect(() => {
    if (!isVerified) return
    const timer = window.setTimeout(() => router.replace('/dashboard'), SUCCESS_REDIRECT_DELAY_MS)
    return () => window.clearTimeout(timer)
  }, [isVerified, router])
  useEffect(() => {
    if (!eventId) {
      router.replace('/create/guests')
      return
    }
    void getSavedEvent(eventId).then((event) => {
      if (
        event.ok &&
        event.data &&
        hasPaidPackage(event.data, isPaymentTesting) &&
        event.data.event_details?.progress_step === 5
      ) {
        setIsVerified(true)
      } else router.replace(`/create/send?eventId=${encodeURIComponent(eventId)}`)
    })
  }, [eventId, router, isPaymentTesting])
  return (
    <AuthenticatedCreationShell
      title={t.success}
      currentStep={4}
      isComplete
      contentClassName="md:pt-0"
    >
      <LocalProviderMockNotice />
      {isVerified ? (
        <Link
          href="/dashboard"
          aria-label={t.goToDashboard}
          className="mx-auto mt-24 flex w-fit max-w-full flex-col items-center gap-[50px] rounded focus-visible:outline-2 focus-visible:outline-offset-8 focus-visible:outline-primary md:mt-[284px]"
        >
          <Image
            src="/guests/success-check.svg"
            alt=""
            width={213}
            height={213}
            className="size-[213px]"
          />
          <h1 className="text-center text-[24px] font-medium leading-normal text-success">
            {t.success}
          </h1>
        </Link>
      ) : (
        <p role="status" className="py-20 text-center">
          {t.loading}
        </p>
      )}
    </AuthenticatedCreationShell>
  )
}
