'use client'

import Script from 'next/script'
import { useEffect, useRef, useState } from 'react'
import type { CheckoutSession } from '@/services/payment/checkout-service'
import { he } from '@/i18n/he'

interface Props {
  session: CheckoutSession
  onSuccess: () => void
  onFailure: () => void
}

export function CheckoutFrame({ session, onSuccess, onFailure }: Props): React.JSX.Element {
  const form = useRef<HTMLFormElement>(null)
  const iframe = useRef<HTMLIFrameElement>(null)
  const callbacks = useRef({ onSuccess, onFailure })
  const [isJqueryReady, setIsJqueryReady] = useState(false)
  const [isAwaitingConfirmation, setIsAwaitingConfirmation] = useState(false)
  useEffect(() => {
    callbacks.current = { onSuccess, onFailure }
  }, [onSuccess, onFailure])
  useEffect(() => {
    let isComplete = false
    const listener = (event: MessageEvent): void => {
      if (
        event.origin !== window.location.origin ||
        event.source !== iframe.current?.contentWindow ||
        isComplete
      )
        return
      let data: unknown = event.data
      if (typeof data === 'string') {
        try {
          data = JSON.parse(data)
        } catch {
          return
        }
      }
      if (!data || typeof data !== 'object') return
      const result = data as Record<string, unknown>
      if (result.paymentId !== undefined && result.paymentId !== session.paymentId) return
      if (result.success === true && result.paymentId === session.paymentId) {
        isComplete = true
        callbacks.current.onSuccess()
      } else if (result.pending === true) {
        setIsAwaitingConfirmation(true)
      } else if (result.error === true) {
        isComplete = true
        callbacks.current.onFailure()
      }
    }
    window.addEventListener('message', listener)
    const timeout = window.setTimeout(() => {
      if (!isComplete) setIsAwaitingConfirmation(true)
    }, 120_000)
    // Attach the result listener before submitting; cleanup cancels a dev remount.
    const submission = window.setTimeout(() => {
      const paymentForm = form.current
      if (!paymentForm) return
      // Build absolute callback URLs after mounting so SSR and browser markup agree.
      for (const name of ['success_url_address', 'fail_url_address', 'notify_url_address']) {
        const input = paymentForm.elements.namedItem(name)
        if (input instanceof HTMLInputElement)
          input.value = new URL(input.value, window.location.origin).href
      }
      paymentForm.submit()
    }, 150)
    return () => {
      window.clearTimeout(timeout)
      window.clearTimeout(submission)
      window.removeEventListener('message', listener)
    }
  }, [session])
  return (
    <section
      aria-label={he.invitationSending.paymentTitle}
      className="mx-auto mt-6 w-full max-w-[600px]"
    >
      {session.applePay && (
        <Script
          src="https://direct.tranzila.com/Tranzila_files/jquery.js"
          onReady={() => setIsJqueryReady(true)}
        />
      )}
      {session.applePay && isJqueryReady && (
        <Script
          src="https://direct.tranzila.com/js/tranzilanapple_v3.js"
          onReady={() => {
            const host = window as unknown as {
              jQuery?: { noConflict: (removeAll: boolean) => unknown }
              $n?: unknown
            }
            if (host.jQuery && !host.$n) host.$n = host.jQuery.noConflict(true)
          }}
        />
      )}
      <form
        ref={form}
        action={session.iframeUrl}
        method="post"
        target={'checkout-' + session.paymentId}
      >
        {Object.entries({
          sum: session.amount,
          currency: '1',
          supplier: decodeURIComponent(new URL(session.iframeUrl).pathname.split('/')[1] ?? ''),
          lang: 'il',
          tranmode: 'A',
          cred_type: '1',
          ...(session.thtk ? { new_process: '1', thtk: session.thtk } : {}),
          pdesc: session.paymentId,
          success_url_address: '/api/tranzila/success',
          fail_url_address: '/api/tranzila/failure',
          notify_url_address: '/api/tranzila/notify',
          buttonLabel: he.invitationSending.payNow,
          trBgColor: 'ffffff',
          trTextColor: '333333',
          trButtonColor: 'D4AF37',
          nologo: '1',
          bit_pay: '1',
          ...(session.googlePay ? { google_pay: '1' } : {}),
          ...(session.applePay ? { apple_pay: '1' } : {}),
        }).map(([name, value]) => (
          <input key={name} type="hidden" name={name} value={value} />
        ))}
      </form>
      {isAwaitingConfirmation && (
        <p role="status" className="text-center text-sm text-neutral-600">
          {he.invitationSending.paymentAwaitingConfirmation}
        </p>
      )}
      <iframe
        ref={iframe}
        name={'checkout-' + session.paymentId}
        title={he.invitationSending.paymentTitle}
        allow="payment *"
        className="h-[580px] w-full border border-neutral-300"
      />
    </section>
  )
}
