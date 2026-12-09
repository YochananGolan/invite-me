import { Suspense } from 'react'

import { AuthErrorToast } from '@/components/auth/auth-error-toast'
import { EventFlowStepper } from '@/components/landing/event-flow-stepper'
import { EventTypeGridClient } from '@/components/landing/event-type-grid-client'
import { InfoSections } from '@/components/landing/info-sections'
import { LandingFooter } from '@/components/landing/landing-footer'
import { LandingHero } from '@/components/landing/landing-hero'
import { MobileBottomNav } from '@/components/shell/mobile-tab-bar'
import { PublicNav } from '@/components/shell/public-nav'

/**
 * Public landing home page (Figma file cVa2UIEga92Q2Y3lV2oX8f, node 754-10265).
 *
 * Server Component: composes the landing sections in Figma order inside a
 * single <main> landmark. The navigation now comes from the SHARED system
 * instead of a bespoke landing header — the desktop top-nav (791-5077) via
 * <PublicNav/> (md+) and the public mobile bottom bar (791-337) via
 * <MobileBottomNav variant="public"/> (<md). The hero/stepper/grid/info/footer
 * body is unchanged; the event-type grid keeps its client onSelect wrapper so
 * this page stays an RSC. Extra bottom padding keeps content clear of the fixed
 * mobile bar.
 */
export default function HomePage() {
  return (
    <>
      {/* Shows a toast if the OAuth callback bounced back with ?authError=1.
          useSearchParams needs a Suspense boundary during static generation. */}
      <Suspense fallback={null}>
        <AuthErrorToast />
      </Suspense>
      <div className="relative overflow-x-clip">
        <PublicNav variant="landing" />
        <main className="pb-24 md:pb-0">
          <LandingHero />
          <EventFlowStepper />
          <EventTypeGridClient />
          <InfoSections />
        </main>
      </div>
      <div className="hidden md:block">
        <LandingFooter />
      </div>
      <MobileBottomNav variant="public" />
    </>
  )
}
