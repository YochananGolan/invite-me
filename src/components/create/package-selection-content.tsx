'use client'

import { he } from '@/i18n/he'
import { INVITATION_PLANS, type InvitationPlan } from '@/services/payment/plans'
import type { CheckoutMode } from '@/domain/checkout-mode'
import { PackageCheckoutButton } from '@/components/payment/package-checkout-button'
import {
  PricingIncludedFeatures,
  PricingPhoto,
  PricingPlansTable,
} from '@/components/pricing/pricing-sections'

interface PackageSelectionContentProps {
  onChoose?: (plan: InvitationPlan, mode: CheckoutMode) => void
  isStarting?: boolean
  guestCount?: number
  isDisabled?: boolean
  isTestSelectionEnabled?: boolean
}

/** Presentation only: payment/session services remain in PackageSelectionPage. */
export function PackageSelectionContent({
  onChoose,
  isStarting = false,
  guestCount = 0,
  isDisabled = false,
  isTestSelectionEnabled = false,
}: PackageSelectionContentProps): React.JSX.Element {
  const t = he.invitationSending

  return (
    <div
      dir="rtl"
      className="-mx-4 mt-5 grid w-[calc(100%+32px)] grid-cols-1 items-start gap-y-[21px] bg-white md:mx-0 md:mt-[clamp(40px,7vw,134px)] md:w-full md:grid-cols-[minmax(160px,0.7fr)_minmax(0,1fr)] md:gap-x-[clamp(20px,3vw,50px)] md:gap-y-8 md:pb-8 min-[75rem]:grid-cols-[minmax(0,300px)_minmax(0,531px)_minmax(0,474px)] min-[75rem]:justify-between"
    >
      <div className="order-1 w-full md:row-span-2 min-[75rem]:row-span-1">
        <PricingPhoto />
      </div>
      <PricingPlansTable
        headingId="package-plans-heading"
        heading={t.packagesHeading}
        className="order-2 px-[15px] md:order-3 md:px-0"
        rows={INVITATION_PLANS.map((plan) => ({
          messages: `${plan.messages} ${plan.id === 'addon' ? t.extraMessages : t.messages}`,
          price: `${plan.price} ₪`,
          action: (
            <PackageCheckoutButton
              isDisabled={isStarting || isDisabled || guestCount > plan.messages}
              isTestSelectionEnabled={isTestSelectionEnabled}
              planLabel={`${plan.messages} ${t.messages}`}
              onChoose={(mode) => onChoose?.(plan, mode)}
            />
          ),
        }))}
      />
      <PricingIncludedFeatures
        headingId="package-features-heading"
        heading={t.packageBenefits}
        features={t.benefits}
        className="order-3 px-[15px] md:order-2 md:px-0"
        listClassName="md:grid-cols-2 md:grid-flow-col md:grid-rows-6"
      />
    </div>
  )
}
