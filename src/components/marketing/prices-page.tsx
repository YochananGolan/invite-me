import { MarketingPageLayout } from './marketing-page-layout'
import { he } from '@/i18n/he'
import {
  PricingIncludedFeatures,
  PricingPhoto,
  PricingPlansTable,
} from '@/components/pricing/pricing-sections'

export function PricesPage(): React.JSX.Element {
  return (
    <MarketingPageLayout>
      <section
        aria-labelledby="prices-heading"
        className="page-container-from-tablet flex-1 pb-5 pt-0 md:pb-[50px] md:pt-[50px]"
      >
        <div className="mb-[34px] hidden flex-col items-start gap-2.5 md:flex">
          <h1 id="prices-heading" className="w-full text-right text-xl font-medium text-[#c70700]">
            {he.prices.heading}
          </h1>
          <span aria-hidden="true" className="h-px w-[30px] bg-primary" />
        </div>

        <div className="grid grid-cols-1 items-start gap-0 md:grid-cols-[minmax(160px,0.7fr)_minmax(0,1fr)] md:gap-x-[clamp(20px,3vw,50px)] md:gap-y-8 min-[75rem]:grid-cols-[minmax(200px,0.65fr)_minmax(0,1.15fr)_minmax(0,1fr)]">
          <div className="order-1 w-full md:row-span-2 min-[75rem]:row-span-1">
            <PricingPhoto />
          </div>
          <PricingIncludedFeatures
            headingId="prices-included-heading"
            heading={he.prices.includedHeading}
            features={he.prices.included}
            className="order-3 px-[15px] pt-[23px] md:order-2 md:px-0 md:pt-0"
          />
          <PricingPlansTable
            headingId="prices-plans-heading"
            heading={he.prices.plansHeading}
            rows={he.prices.plans}
            className="order-2 px-[15px] pt-[21px] md:order-3 md:px-0 md:pt-0"
          />
        </div>
      </section>
    </MarketingPageLayout>
  )
}
