import { ContactForm } from './contact-form'
import { MarketingPageLayout } from './marketing-page-layout'
import { he } from '@/i18n/he'

export function ContactPage(): React.JSX.Element {
  return (
    <MarketingPageLayout>
      <section
        aria-labelledby="contact-heading"
        className="mx-auto w-full md:w-[480px] md:max-w-[480px] px-[15px] pb-6 pt-[60px] md:px-0 md:pb-10 md:pt-10"
      >
        <div className="mb-[34px] hidden flex-col items-start gap-2.5 md:flex">
          <h1
            id="contact-heading"
            className="w-full text-right text-base font-medium text-[#c70700] md:text-xl"
          >
            {he.contactPage.heading}
          </h1>
          <span aria-hidden="true" className="h-px w-[30px] bg-primary" />
        </div>

        <ContactForm />
      </section>
    </MarketingPageLayout>
  )
}
