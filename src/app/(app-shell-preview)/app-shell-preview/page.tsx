import { AppTopBarView } from '@/components/shell/app-top-bar'
import { AppMobileTopBar } from '@/components/shell/app-mobile-top-bar'
import { he } from '@/i18n/he'
import { MobileBottomNav } from '@/components/shell/mobile-tab-bar'
import { AuthenticatedCreationShell } from '@/components/create/authenticated-creation-shell'
import { PackageSelectionContent } from '@/components/create/package-selection-content'
import { LocalProviderMockNotice } from '@/components/create/local-provider-mock-notice'
import { WhatsAppImportPreview } from '@/components/guests/whatsapp-import-preview'

interface AppShellPreviewPageProps {
  searchParams: Promise<{
    dir?: string | string[]
    creationStep?: string | string[]
    whatsappImport?: string
  }>
}

/**
 * Deterministic QA surface for the authenticated desktop toolbar.
 *
 * It bypasses the protected route because visual regression must not depend on
 * a real Supabase session. The production AppTopBar still owns logout wiring;
 * this page renders only its presentational view.
 */
export default async function AppShellPreviewPage({
  searchParams,
}: AppShellPreviewPageProps): Promise<React.JSX.Element> {
  const params = await searchParams
  const requestedDirection = Array.isArray(params.dir) ? params.dir[0] : params.dir
  const direction = requestedDirection === 'ltr' ? 'ltr' : 'rtl'
  const creationStep = params.creationStep
  if (process.env.NODE_ENV === 'development' && params.whatsappImport === 'true') {
    return (
      <main dir="rtl" className="min-h-screen bg-white p-8">
        <WhatsAppImportPreview />
      </main>
    )
  }
  if (creationStep === '3' || creationStep === '4') {
    return (
      <AuthenticatedCreationShell
        title={creationStep === '3' ? he.guestCreation.title : he.invitationSending.packagesTitle}
        currentStep={creationStep === '3' ? 3 : 4}
        contentClassName={creationStep === '4' ? 'pb-[76px] md:pb-6' : undefined}
      >
        {creationStep === '4' ? (
          <>
            <LocalProviderMockNotice />
            <PackageSelectionContent />
          </>
        ) : (
          <div aria-hidden="true" className="h-40" />
        )}
      </AuthenticatedCreationShell>
    )
  }

  return (
    <main dir={direction} className="min-h-screen bg-white">
      {/* Match the production shell's physical 75px right-sidebar inset.
          The desktop top bar is md+ only; the mobile top bar is <md only, so
          the two never overlap at a given viewport. Rendering both lets the
          mobile logout control be verified at a mobile viewport without a real
          Supabase session (the production AppMobileTopBar still owns the real
          sign-out wiring). */}
      <div className="mr-[75px]">
        <AppTopBarView title={he.appShell.previewTitle} />
      </div>
      <AppMobileTopBar title={he.appShell.previewTitle} />
      <MobileBottomNav variant="app" />
    </main>
  )
}
