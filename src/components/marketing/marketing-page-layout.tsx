import type { ReactNode } from 'react'

import { LandingFooter } from '@/components/landing/landing-footer'

/** Keep spare viewport height before the footer on every public content page. */
export function MarketingPageLayout({ children }: { children: ReactNode }): React.JSX.Element {
  return (
    <div dir="rtl" className="flex flex-1 flex-col">
      {children}
      <div className="mt-auto hidden md:block">
        <LandingFooter hasTopSpacing={false} />
      </div>
    </div>
  )
}
