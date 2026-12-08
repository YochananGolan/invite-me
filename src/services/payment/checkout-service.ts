import { apiPost } from '@/lib/api'
import { getSavedEvent } from '@/services/events/event-save-service'
import type { EventRow } from '@/services/events/event-row'
import type { ApiResult } from '@/lib/api'
import type { CheckoutMode } from '@/domain/checkout-mode'

export interface MockCheckoutSession {
  mode: 'mock'
}

export interface PaymentStatus {
  status: 'unpaid' | 'pending' | 'success' | 'failed'
  planId: string | null
  isMock?: boolean
  isTestPayment?: boolean
}

export interface CheckoutSession {
  paymentId: string
  amount: string
  thtk: string
  iframeUrl: string
  googlePay: boolean
  applePay: boolean
}

/** Legacy UI resumes from the package saved on the event, without polling. */
export function hasPaidPackage(event: EventRow | null, allowTestPayment: boolean): boolean {
  return (
    Boolean(event?.selected_plan) &&
    (event?.event_details?.provider_test_payment !== true || allowTestPayment)
  )
}

function parseCheckout(raw: unknown): CheckoutSession | MockCheckoutSession {
  if (typeof raw !== 'object' || raw === null) throw new Error('Invalid checkout response')
  const value = raw as Record<string, unknown>
  if (value.mode === 'mock' && value.isTestPayment === true && typeof value.paymentId === 'string')
    return { mode: 'mock' }
  if (
    typeof value.paymentId !== 'string' ||
    typeof value.amount !== 'string' ||
    typeof value.thtk !== 'string' ||
    typeof value.iframeUrl !== 'string'
  ) {
    throw new Error('Invalid checkout response')
  }
  return {
    paymentId: value.paymentId,
    amount: value.amount,
    thtk: value.thtk,
    iframeUrl: value.iframeUrl,
    googlePay: value.googlePay === true,
    applePay: value.applePay === true,
  }
}

export const checkoutService = {
  /** Compatibility for service callers; this reads the existing events repository. */
  async status(eventId: string): Promise<ApiResult<PaymentStatus>> {
    const result = await getSavedEvent(eventId)
    if (!result.ok) return result
    const isPaid = hasPaidPackage(result.data, false)
    return {
      ok: true,
      data: {
        status: isPaid ? 'success' : 'unpaid',
        planId: isPaid ? (result.data?.selected_plan ?? null) : null,
      },
    }
  },
  start(
    eventId: string,
    planId: string,
    paymentMode?: CheckoutMode,
  ): Promise<ApiResult<CheckoutSession | MockCheckoutSession>> {
    return apiPost<CheckoutSession | MockCheckoutSession>(
      '/api/tranzila/handshake',
      { eventId, planId, ...(paymentMode ? { paymentMode } : {}) },
      { parse: parseCheckout },
    )
  },
  startAddon(
    eventId: string,
    quantity: number,
    paymentMode: CheckoutMode,
  ): Promise<ApiResult<CheckoutSession | MockCheckoutSession>> {
    return apiPost(
      '/api/tranzila/handshake',
      { eventId, planId: 'addon', quantity, paymentMode },
      { parse: parseCheckout },
    )
  },
}
