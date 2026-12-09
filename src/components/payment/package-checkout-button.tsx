'use client'

import dynamic from 'next/dynamic'
import { CheckoutMode } from '@/domain/checkout-mode'
import { he } from '@/i18n/he'

const TestPackageCheckoutButton = dynamic(() =>
  import('@/components/development/test-package-checkout-button').then(
    (module) => module.TestPackageCheckoutButton,
  ),
)

interface PackageCheckoutButtonProps {
  isDisabled: boolean
  isTestSelectionEnabled: boolean
  planLabel: string
  onChoose: (mode: CheckoutMode) => void
}

export function PackageCheckoutButton({
  isDisabled,
  isTestSelectionEnabled,
  planLabel,
  onChoose,
}: PackageCheckoutButtonProps): React.JSX.Element {
  const buttonClassName =
    'flex h-[20px] w-[57px] cursor-pointer items-center justify-center rounded-[14px] border border-primary px-px text-[14px] leading-none text-primary transition-colors hover:bg-primary hover:text-white focus-visible:outline-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-50 md:h-[26px] md:w-[75px]'
  if (isTestSelectionEnabled)
    return (
      <TestPackageCheckoutButton
        isDisabled={isDisabled}
        planLabel={planLabel}
        buttonClassName={buttonClassName}
        onChoose={onChoose}
      />
    )
  return (
    <button
      type="button"
      disabled={isDisabled}
      onClick={() => onChoose(CheckoutMode.Tranzila)}
      className={buttonClassName}
    >
      {he.invitationSending.choose}
    </button>
  )
}
