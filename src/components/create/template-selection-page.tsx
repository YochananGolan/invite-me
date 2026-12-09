'use client'

import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'

import { EventProgressSteps } from './event-progress-steps'
import { EventDetailsDialog } from './event-details-dialog'
import { EventTypeSelector } from './event-type-selector'
import { TemplateGrid } from './template-grid'
import type { EventType } from '@/domain/event-types'
import { useEventDraft } from '@/hooks/use-event-draft'
import { he } from '@/i18n/he'
import { ROUTES } from '@/components/shell/nav-items'
import { LandingFooter } from '@/components/landing/landing-footer'
import { MobileBottomNav } from '@/components/shell/mobile-tab-bar'
import { PublicNav } from '@/components/shell/public-nav'
import { clearEventDraft } from '@/services/event-draft/event-draft-session'
import { clearInvitationDocument } from '@/services/invitation-document/invitation-document-session'
import { clearCreatedEventId } from '@/services/events/event-save-service'
import {
  clearMediaLibrary,
  importInvitationImage,
} from '@/services/invitation-document/invitation-media-service'
import { IMAGE_ACCEPT, MediaError } from '@/domain/invitation-media'
import { prepareCustomInvitation } from '@/services/invitation-document/custom-invitation-service'
import { useAuth } from '@/services/auth/use-auth'
import { AuthStatus } from '@/services/auth/auth-state'
import { AuthModal } from '@/components/auth/auth-modal'

interface TemplateSelectionPageProps {
  initialEventType: EventType
}

export function TemplateSelectionPage({
  initialEventType,
}: TemplateSelectionPageProps): React.JSX.Element {
  const router = useRouter()
  const auth = useAuth()
  const [eventType, setEventType] = useState(initialEventType)
  const [isDetailsDialogOpen, setIsDetailsDialogOpen] = useState(false)
  const fileInput = useRef<HTMLInputElement>(null)
  const [isUploading, setIsUploading] = useState(false)
  const [uploadError, setUploadError] = useState('')
  const [isPreparing, setIsPreparing] = useState(false)
  const [isAuthOpen, setIsAuthOpen] = useState(false)
  const preparingRef = useRef(false)
  const { draft, startDraft, updateDraft, saveDraft } = useEventDraft()

  useEffect(() => {
    // Entering selection starts a new flow; saved server events remain untouched.
    clearEventDraft()
    clearInvitationDocument()
    clearCreatedEventId()
    clearMediaLibrary()
  }, [])

  const handleEventTypeChange = (nextEventType: EventType) => {
    setEventType(nextEventType)
    router.replace(`${ROUTES.create}?type=${encodeURIComponent(nextEventType)}`, { scroll: false })
  }

  const selector = <EventTypeSelector value={eventType} onValueChange={handleEventTypeChange} />

  const handleTemplateSelect = (templateId: string): void => {
    clearInvitationDocument()
    if (!templateId.startsWith('custom:')) clearMediaLibrary()
    setUploadError('')
    startDraft(eventType, templateId)
    setIsDetailsDialogOpen(true)
  }

  const handleDraftSubmit = async (nextDraft: NonNullable<typeof draft>): Promise<void> => {
    if (preparingRef.current) return
    if (!nextDraft.templateId.startsWith('custom:')) {
      saveDraft(nextDraft)
      setIsDetailsDialogOpen(false)
      router.push(ROUTES.invitationDesign)
      return
    }
    preparingRef.current = true
    setIsPreparing(true)
    setUploadError('')
    try {
      await prepareCustomInvitation(nextDraft)
      saveDraft(nextDraft)
      setIsDetailsDialogOpen(false)
      // The existing protected guests page persists the prepared checkpoint after auth.
      if (auth.status === AuthStatus.SignedIn && auth.user) router.push(ROUTES.createGuests)
      else setIsAuthOpen(true)
    } catch (error) {
      setUploadError(
        he.invitationMedia.errors[error instanceof MediaError ? error.code : 'storage'],
      )
    } finally {
      preparingRef.current = false
      setIsPreparing(false)
    }
  }

  const uploadTemplate = async (file: File): Promise<void> => {
    if (isUploading) return
    setIsUploading(true)
    setUploadError('')
    try {
      const asset = await importInvitationImage(file, 'background')
      handleTemplateSelect(`custom:${asset.id}`)
    } catch (error) {
      setUploadError(
        he.invitationMedia.errors[error instanceof MediaError ? error.code : 'storage'],
      )
    } finally {
      setIsUploading(false)
      if (fileInput.current) fileInput.current.value = ''
    }
  }

  return (
    <>
      <PublicNav mobileSecondary={selector} breadcrumbLabel={he.templateSelection.breadcrumb} />
      <main className="min-w-0 overflow-x-clip pb-[73px] md:pb-0">
        <div className="page-container flex flex-col pt-[20px] md:pt-[16px]">
          <div dir="rtl" className="flex w-full min-w-0 items-center justify-between gap-4">
            <div dir="rtl" className="hidden shrink-0 md:block">
              {selector}
            </div>
            <div className="w-full min-w-0 md:max-w-[698px] md:flex-1">
              <EventProgressSteps currentStep={2} />
            </div>
          </div>
          <div className="mt-[20px] md:mt-[29px]">
            <input
              ref={fileInput}
              type="file"
              accept={IMAGE_ACCEPT}
              className="sr-only"
              aria-label={he.templateSelection.uploadTemplate}
              onChange={(event) => {
                const file = event.target.files?.[0]
                if (file) void uploadTemplate(file)
              }}
            />
            {uploadError && (
              <p role="alert" className="mb-3 text-sm text-danger">
                {uploadError}
              </p>
            )}
            <TemplateGrid
              eventType={eventType}
              onTemplateSelect={handleTemplateSelect}
              onUploadTemplate={() => fileInput.current?.click()}
              isUploading={isUploading}
            />
          </div>
        </div>
        <div className="mt-[80px] hidden md:block">
          <LandingFooter hasTopSpacing={false} />
        </div>
      </main>
      <MobileBottomNav variant="public" activeKeyOverride="home" />
      <EventDetailsDialog
        draft={draft}
        open={isDetailsDialogOpen}
        onOpenChange={setIsDetailsDialogOpen}
        onDraftChange={updateDraft}
        onSubmit={(nextDraft) => void handleDraftSubmit(nextDraft)}
        isSubmitting={
          isPreparing ||
          (Boolean(draft?.templateId.startsWith('custom:')) &&
            auth.status === AuthStatus.Initialising)
        }
        submitError={uploadError}
      />
      <AuthModal open={isAuthOpen} onOpenChange={setIsAuthOpen} redirectTo={ROUTES.createGuests} />
    </>
  )
}
