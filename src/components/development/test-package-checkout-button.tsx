'use client'

import * as Select from '@radix-ui/react-select'
import { CheckoutMode } from '@/domain/checkout-mode'
import { he } from '@/i18n/he'

interface TestPackageCheckoutButtonProps {
  isDisabled: boolean
  planLabel: string
  buttonClassName: string
  onChoose: (mode: CheckoutMode) => void
}

/** Temporary stand-only controls; the payment endpoint independently checks its flag. */
export function TestPackageCheckoutButton({
  isDisabled,
  planLabel,
  buttonClassName,
  onChoose,
}: TestPackageCheckoutButtonProps): React.JSX.Element {
  const t = he.invitationSending
  return (
    <Select.Root
      dir="rtl"
      value=""
      disabled={isDisabled}
      onValueChange={(mode) => {
        if (mode === CheckoutMode.Simulate || mode === CheckoutMode.Tranzila) onChoose(mode)
      }}
    >
      <Select.Trigger asChild aria-label={`${t.testPaymentChoice}: ${planLabel}`}>
        <button type="button" className={buttonClassName}>
          {t.choose}
        </button>
      </Select.Trigger>
      <Select.Portal>
        <Select.Content
          position="popper"
          side="top"
          align="start"
          sideOffset={8}
          collisionPadding={15}
          className="z-50 max-w-[calc(100vw-30px)] outline-none"
        >
          <Select.Viewport className="flex flex-col gap-2 p-1">
            {[
              { mode: CheckoutMode.Simulate, label: t.testSkipPayment },
              { mode: CheckoutMode.Tranzila, label: t.testTranzilaPayment },
            ].map((choice) => (
              <Select.Item
                key={choice.mode}
                value={choice.mode}
                className="cursor-pointer rounded-full border border-primary bg-white px-4 py-2 text-center text-sm text-primary shadow-section outline-none select-none data-[highlighted]:bg-primary data-[highlighted]:text-white"
              >
                <Select.ItemText>{choice.label}</Select.ItemText>
              </Select.Item>
            ))}
          </Select.Viewport>
        </Select.Content>
      </Select.Portal>
    </Select.Root>
  )
}
