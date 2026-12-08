'use client'
import * as Dialog from '@radix-ui/react-dialog'
import Image from 'next/image'
import { Button } from '@/components/base/button'
import { CheckoutFrame } from '@/components/payment/checkout-frame'
import type { CheckoutSession } from '@/services/payment/checkout-service'
import { ADDON_PRICE, MAX_ADDON_QUANTITY } from '@/domain/guest-resend'
import { CheckoutMode } from '@/domain/checkout-mode'
import { useProviderTestModes } from '@/components/development/provider-test-mode-context'
import { he } from '@/i18n/he'

interface Props {
  open: boolean
  remaining: number
  quantity: number
  isBuying: boolean
  session: CheckoutSession | null
  message: string
  onQuantity: (q: number) => void
  onPay: (mode: CheckoutMode) => void
  onClose: () => void
  onSuccess: () => void
  onFailure: () => void
}
export function GuestQuotaDialog({
  open,
  remaining,
  quantity,
  isBuying,
  session,
  message,
  onQuantity,
  onPay,
  onClose,
  onSuccess,
  onFailure,
}: Props): React.JSX.Element {
  const isPaymentTesting = useProviderTestModes().payment
  const t = he.guestResend
  return (
    <Dialog.Root
      open={open}
      onOpenChange={(next) => {
        if (!next) onClose()
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-black/30" />
        <Dialog.Content
          dir="rtl"
          className="fixed inset-x-0 top-1/2 z-50 flex max-h-[90vh] -translate-y-1/2 flex-col items-center overflow-y-auto bg-white px-4 py-10 focus:outline-none"
        >
          <div className="w-full max-w-[474px]">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-neutral-300 pb-[10px]">
              <Dialog.Title className="text-xl font-medium text-danger">
                {t.quotaTitle}
              </Dialog.Title>
              <Dialog.Description className="text-xl text-neutral-900">
                {t.remaining.replace('{count}', String(remaining))}
              </Dialog.Description>
            </div>
            <div className="flex min-h-[50px] flex-wrap items-center gap-[10px] py-3 text-lg text-neutral-900">
              <span className="min-w-0 flex-1">{t.addon}</span>
              <div
                className="flex h-[28px] w-[69px] items-center justify-between rounded-[18px] border border-neutral-300"
                aria-label={t.quantity}
              >
                <button
                  type="button"
                  disabled={isBuying || Boolean(session) || quantity <= 1}
                  onClick={() => onQuantity(quantity - 1)}
                  aria-label={t.decrease}
                  className="flex h-7 w-6 cursor-pointer items-center justify-center disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <Image src="/guests/list/addon-minus.svg" alt="" width={10} height={9} />
                </button>
                <span className="min-w-4 text-center" dir="ltr">
                  {quantity}
                </span>
                <button
                  type="button"
                  disabled={isBuying || Boolean(session) || quantity >= MAX_ADDON_QUANTITY}
                  onClick={() => onQuantity(quantity + 1)}
                  aria-label={t.increase}
                  className="flex h-7 w-6 cursor-pointer items-center justify-center disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <Image src="/guests/list/addon-plus.svg" alt="" width={10} height={10} />
                </button>
              </div>
              <span className="whitespace-nowrap" dir="rtl">
                {quantity * ADDON_PRICE} ₪
              </span>
            </div>
            {!session && (
              <div className="mt-5 flex gap-[30px]">
                <Button
                  variant="outline"
                  disabled={isBuying}
                  className="h-[42px] flex-1"
                  onClick={onClose}
                >
                  {t.cancel}
                </Button>
                <Button
                  disabled={isBuying}
                  className="h-[42px] flex-1"
                  onClick={() => onPay(CheckoutMode.Tranzila)}
                >
                  {isBuying ? he.invitationSending.loading : t.pay}
                </Button>
              </div>
            )}
            {!session && isPaymentTesting && (
              <Button
                variant="outline"
                disabled={isBuying}
                className="mt-3 w-full"
                onClick={() => onPay(CheckoutMode.Simulate)}
              >
                {he.invitationSending.testSkipPayment}
              </Button>
            )}
            {message && (
              <p role="status" className="mt-4 text-center text-sm text-neutral-600">
                {message}
              </p>
            )}
            {session && (
              <>
                <CheckoutFrame session={session} onSuccess={onSuccess} onFailure={onFailure} />
                <Button variant="outline" className="mt-4 w-full" onClick={onClose}>
                  {t.cancel}
                </Button>
              </>
            )}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
