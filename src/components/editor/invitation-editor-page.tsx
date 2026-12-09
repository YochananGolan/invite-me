'use client'

import Image from 'next/image'
import dynamic from 'next/dynamic'
import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'

import { Button } from '@/components/base/button'
import { Dialog } from '@/components/base/dialog'
import { AuthModal } from '@/components/auth/auth-modal'
import { ROUTES } from '@/components/shell/nav-items'
import { he } from '@/i18n/he'
import type { EventDraft } from '@/domain/event-draft'
import { EVENT_TYPES, isEventType, type EventType } from '@/domain/event-types'
import { clearMediaLibrary } from '@/services/invitation-document/invitation-media-service'
import { clearEventDraft, readEventDraft } from '@/services/event-draft/event-draft-session'
import { saveEventDraft } from '@/services/event-draft/event-draft-session'
import { clearCreatedEventId, saveCurrentEvent } from '@/services/events/event-save-service'
import { ACTIVE_EVENT_EXISTS, ACTIVE_EVENT_REDIRECT } from '@/services/events/active-event-service'
import { AuthStatus } from '@/services/auth/auth-state'
import { useAuth } from '@/services/auth/use-auth'
import {
  clearInvitationDocument,
  readInvitationDocument,
} from '@/services/invitation-document/invitation-document-session'
import { EditorToolPanel, type ImplementedEditorTool } from './editor-tool-panels'
import type { BackgroundTint } from './editor-background-panel'
import { EditorZoomControls } from './editor-zoom-controls'
import type { InvitationCanvasHandle, TextSelection } from './invitation-canvas'
import { useEditorExitGuard } from './use-editor-exit-guard'
import { saveExistingInvitation } from '@/services/invitation-document/saved-invitation-service'
import { EditorPhotoDialog } from './editor-photo-dialog'
import type { TemplatePhotoSelection } from './template-photo-objects'
import { DEFAULT_INVITATION_TEMPLATE_ID } from '@/domain/invitation-templates'

const InvitationCanvas = dynamic(
  () => import('./invitation-canvas').then((module) => module.InvitationCanvas),
  { ssr: false },
)

const EDITOR_TOOLS = [
  {
    key: 'template',
    icon: '/editor/menu-template.svg',
    mobileIcon: '/editor/mobile-template.svg',
    label: he.invitationEditor.tools.template,
  },
  {
    key: 'text',
    icon: '/editor/menu-text.svg',
    mobileIcon: '/editor/mobile-text.svg',
    label: he.invitationEditor.tools.text,
  },
  {
    key: 'image',
    icon: '/editor/menu-image.svg',
    mobileIcon: '/editor/mobile-image.svg',
    label: he.invitationEditor.tools.image,
  },
  {
    key: 'sticker',
    icon: '/editor/menu-sticker.svg',
    mobileIcon: '/editor/mobile-sticker.svg',
    label: he.invitationEditor.tools.sticker,
  },
  {
    key: 'background',
    icon: '/editor/menu-background.svg',
    mobileIcon: '/editor/mobile-background.svg',
    label: he.invitationEditor.tools.background,
  },
] as const

interface EditorToolsProps {
  selectedTool: ImplementedEditorTool | null
  onSelect: (tool: ImplementedEditorTool) => void
  isPanelOpen: boolean
  isReady: boolean
}

function EditorTools({
  selectedTool,
  onSelect,
  isPanelOpen,
  isReady,
}: EditorToolsProps): React.JSX.Element {
  return (
    <nav
      aria-label={he.invitationEditor.toolsAriaLabel}
      className={`fixed inset-x-0 z-30 h-[41px] border-t bg-white md:inset-y-0 md:right-0 md:left-auto md:h-auto md:w-[74px] md:border-t-0 md:border-l md:border-l-[#e0e0e0] ${selectedTool ? 'border-danger' : 'border-transparent'} ${isPanelOpen ? 'bottom-0' : 'bottom-[66px]'}`}
    >
      <ul className="flex h-full items-center justify-between px-[15px] md:flex-col md:justify-start md:gap-[10px] md:px-0">
        {EDITOR_TOOLS.map((tool) => {
          const isSelected = selectedTool === tool.key
          const isImplemented = true
          const icon = isSelected ? `/editor/menu-${tool.key}-active.svg` : tool.icon
          const mobileIcon = isSelected ? `/editor/mobile-${tool.key}-active.svg` : tool.mobileIcon

          return (
            <li
              key={tool.key}
              className="relative flex h-full items-end md:h-auto md:w-full md:items-center"
            >
              {isSelected ? (
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute top-0 left-0 h-px w-[30px] bg-danger md:-left-px md:h-full md:w-px"
                />
              ) : null}
              <button
                type="button"
                disabled={!isReady}
                aria-pressed={isSelected}
                aria-label={tool.label}
                onClick={() => isImplemented && onSelect(tool.key)}
                className={`flex size-[30px] items-center justify-center focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-40 md:h-[72px] md:w-full md:flex-col md:justify-start md:gap-[5px] md:pt-[10px] md:text-[12px] md:leading-3 ${isImplemented ? 'cursor-pointer' : 'cursor-default'} ${isSelected ? 'text-danger' : 'text-primary'}`}
              >
                <Image
                  src={mobileIcon}
                  alt=""
                  width={30}
                  height={30}
                  className="size-[30px] md:hidden"
                />
                <Image
                  src={icon}
                  alt=""
                  width={38}
                  height={38}
                  className="hidden size-[38px] md:block"
                />
                <span className="hidden md:block">{tool.label}</span>
              </button>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}

function HistoryControls({
  onUndo,
  onRedo,
}: {
  onUndo: () => void
  onRedo: () => void
}): React.JSX.Element {
  return (
    <div className="flex items-center gap-[11px]" dir="ltr">
      <button
        type="button"
        aria-label={he.invitationEditor.actions.undo}
        onClick={onUndo}
        className="flex size-9 cursor-pointer items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary md:size-10"
      >
        <Image
          src="/editor/mobile-undo.svg"
          alt=""
          width={36}
          height={36}
          className="size-9 md:hidden"
          style={{ transform: 'scaleX(-1)' }}
        />
        <Image
          src="/editor/undo.svg"
          alt=""
          width={40}
          height={40}
          className="hidden size-10 md:block"
          style={{ transform: 'scaleX(-1)' }}
        />
      </button>
      <button
        type="button"
        aria-label={he.invitationEditor.actions.redo}
        onClick={onRedo}
        className="flex size-9 cursor-pointer items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary md:size-10"
      >
        <Image
          src="/editor/mobile-redo.svg"
          alt=""
          width={36}
          height={36}
          className="size-9 md:hidden"
        />
        <Image
          src="/editor/redo.svg"
          alt=""
          width={40}
          height={40}
          className="hidden size-10 md:block"
        />
      </button>
    </div>
  )
}

interface EditorFooterProps {
  onBack: () => void
  onSave: () => void
  onUndo: () => void
  onRedo: () => void
  isReady: boolean
  saveStatus: string
  zoom: number
  onZoomChange: (zoom: number) => void
  isPanelOpen: boolean
}

function EditorFooter({
  onBack,
  onSave,
  onUndo,
  onRedo,
  isReady,
  saveStatus,
  zoom,
  onZoomChange,
  isPanelOpen,
}: EditorFooterProps): React.JSX.Element {
  return (
    <footer
      className={`fixed inset-x-0 bottom-0 z-10 h-[66px] bg-white md:h-[81px] md:border-t md:border-[#e0e0e0] md:bg-neutral-200 ${isPanelOpen ? 'md:right-[400px]' : 'md:right-[74px]'}`}
    >
      <div
        className="absolute top-[15px] left-[15px] flex items-center gap-5 md:top-[20px] md:left-4 md:gap-[26px] max-[1100px]:gap-2"
        dir="ltr"
      >
        <Button
          variant="outline"
          className="h-9 w-[124px] whitespace-nowrap bg-white px-2 py-0 text-base md:h-[42px] md:w-[140px] md:text-lg"
          disabled={!isReady}
          onClick={onSave}
        >
          {he.invitationEditor.actions.save}
        </Button>
        <button
          type="button"
          className="cursor-pointer text-base text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary md:text-lg"
          onClick={onBack}
        >
          {he.invitationEditor.actions.back}
        </button>
      </div>

      <div className="absolute top-[15px] right-[15px] md:top-[20px] md:right-[17px]">
        <div className="flex items-center gap-2 md:gap-[30px] max-[1100px]:gap-2" dir="ltr">
          <HistoryControls onUndo={onUndo} onRedo={onRedo} />
          <div className="hidden md:block">
            <EditorZoomControls zoom={zoom} onChange={onZoomChange} disabled={!isReady} />
          </div>
        </div>
      </div>
      {saveStatus ? (
        <span
          role="status"
          className="absolute bottom-full left-4 rounded-t bg-white px-3 py-1 text-sm text-primary"
        >
          {saveStatus}
        </span>
      ) : null}
    </footer>
  )
}

export function InvitationEditorPage({
  savedEventId,
}: { savedEventId?: string } = {}): React.JSX.Element {
  const router = useRouter()
  const auth = useAuth()
  const canvasRef = useRef<InvitationCanvasHandle>(null)
  const hasEditorInteractionRef = useRef(false)
  const [selectedTool, setSelectedTool] = useState<ImplementedEditorTool | null>(null)
  const [eventType, setEventType] = useState<string>(he.invitationEditor.defaultEventType)
  // Browsing another template category must never change the event being created.
  const [templateCategory, setTemplateCategory] = useState<EventType>(EVENT_TYPES[0])
  const [draft, setDraft] = useState<EventDraft | null>(null)
  const [selectedTemplateId, setSelectedTemplateId] = useState(DEFAULT_INVITATION_TEMPLATE_ID)
  const [isDraftReady, setIsDraftReady] = useState(false)
  const [isCanvasReady, setIsCanvasReady] = useState(false)
  const [hasCanvasError, setHasCanvasError] = useState(false)
  const [selection, setSelection] = useState<TextSelection | null>(null)
  const [photoSelection, setPhotoSelection] = useState<TemplatePhotoSelection | null>(null)
  const [saveStatus, setSaveStatus] = useState('')
  const [zoom, setZoom] = useState(1)
  const [backgroundTint, setBackgroundTint] = useState<BackgroundTint>({
    color: '#FFFFFF',
    opacity: 0,
  })
  const [isAddingSticker, setIsAddingSticker] = useState(false)
  const [isAddingImage, setIsAddingImage] = useState(false)
  const [isApplyingTemplate, setIsApplyingTemplate] = useState(false)
  const [isExitDialogOpen, setIsExitDialogOpen] = useState(false)
  const [isAuthOpen, setIsAuthOpen] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const isLeavingRef = useRef(false)

  const { leaveViaBrowserBack, cancelBrowserBack } = useEditorExitGuard(
    isDraftReady,
    isLeavingRef,
    () => setIsExitDialogOpen(true),
  )

  useEffect(() => {
    const currentDraft = readEventDraft()
    const savedDocument = currentDraft ? null : readInvitationDocument()
    setDraft(currentDraft)
    setSelectedTemplateId(
      currentDraft?.templateId ?? savedDocument?.templateId ?? DEFAULT_INVITATION_TEMPLATE_ID,
    )
    setEventType(currentDraft?.eventType ?? he.invitationEditor.defaultEventType)
    const initialEventType = currentDraft?.eventType ?? he.invitationEditor.defaultEventType
    setTemplateCategory(isEventType(initialEventType) ? initialEventType : EVENT_TYPES[0])
    setIsDraftReady(true)
  }, [])

  const handleBack = (): void => {
    cancelBrowserBack()
    setIsExitDialogOpen(true)
  }

  const confirmExit = (): void => {
    isLeavingRef.current = true
    clearEventDraft()
    clearInvitationDocument()
    if (!savedEventId) clearCreatedEventId()
    clearMediaLibrary()
    setDraft(null)
    setIsExitDialogOpen(false)
    if (!leaveViaBrowserBack())
      router.push(
        savedEventId
          ? `${ROUTES.invitation}?eventId=${encodeURIComponent(savedEventId)}`
          : `${ROUTES.create}?type=${encodeURIComponent(eventType)}`,
      )
  }

  const handleToolSelect = (tool: ImplementedEditorTool): void => {
    if (!isCanvasReady) return
    const shouldAddText = tool === 'text' && !hasEditorInteractionRef.current && !selection
    hasEditorInteractionRef.current = true
    if (shouldAddText) canvasRef.current?.addText(he.invitationEditor.panels.text.placeholder)
    setSelectedTool(tool)
  }

  const closeMobilePanel = (): void => {
    if (window.matchMedia('(max-width: 767px)').matches) setSelectedTool(null)
  }

  const handleTemplateSelect = async (templateId: string): Promise<void> => {
    setIsApplyingTemplate(true)
    try {
      const didApply = await canvasRef.current?.applyTemplate(templateId)
      if (!didApply) return
      setSelectedTemplateId(templateId)
      if (draft) {
        const nextDraft = { ...draft, templateId }
        setDraft(nextDraft)
        saveEventDraft(nextDraft)
      }
      closeMobilePanel()
    } finally {
      setIsApplyingTemplate(false)
    }
  }

  const handleSave = async (): Promise<void> => {
    if (isSaving || isAddingImage) return
    setIsSaving(true)
    try {
      if (!(await canvasRef.current?.save())) {
        setSaveStatus(he.invitationEditor.actions.saveFailed)
        return
      }
      // The explicit checkpoint is saved before auth can redirect to Google.
      isLeavingRef.current = true
      if (savedEventId) {
        if (auth.status !== AuthStatus.SignedIn || !auth.user) {
          isLeavingRef.current = false
          setSaveStatus(he.invitationEditor.actions.saveFailed)
          return
        }
        const saved = await saveExistingInvitation(auth.user.id, savedEventId)
        if (!saved.ok) {
          isLeavingRef.current = false
          setSaveStatus(he.invitationEditor.actions.saveFailed)
          return
        }
        router.push(`${ROUTES.invitation}?eventId=${encodeURIComponent(savedEventId)}`)
        return
      }
      if (auth.status !== AuthStatus.SignedIn || !auth.user) {
        setIsAuthOpen(true)
        return
      }
      const result = await saveCurrentEvent(auth.user.id)
      if (!result.ok) {
        if (result.error.code === ACTIVE_EVENT_EXISTS) {
          clearCreatedEventId()
          router.replace(ACTIVE_EVENT_REDIRECT)
          return
        }
        isLeavingRef.current = false
        setSaveStatus(he.invitationEditor.actions.saveFailed)
        return
      }
      isLeavingRef.current = true
      router.push(`${ROUTES.createGuests}?eventId=${encodeURIComponent(result.data.id)}`)
    } catch {
      isLeavingRef.current = false
      setSaveStatus(he.invitationEditor.actions.saveFailed)
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <div className="h-dvh overflow-hidden bg-neutral-200" dir="rtl">
      <main
        className={`relative flex h-[calc(100dvh-107px)] items-start overflow-auto pt-[47px] md:h-[calc(100dvh-81px)] md:pt-5 ${selectedTool ? 'md:mr-[400px]' : 'md:mr-[74px]'}`}
        onClick={(event) => {
          if (event.target === event.currentTarget) setSelectedTool(null)
        }}
      >
        {isDraftReady ? (
          <InvitationCanvas
            ref={canvasRef}
            draft={draft}
            templateId={selectedTemplateId}
            onSelectionChange={setSelection}
            onEditPhoto={setPhotoSelection}
            onObjectSelected={() => {
              hasEditorInteractionRef.current = true
            }}
            onReady={() => setIsCanvasReady(true)}
            onError={() => setHasCanvasError(true)}
            onDirty={() => setSaveStatus('')}
            onEditText={() => setSelectedTool('text')}
            onViewZoomChange={setZoom}
            onBackgroundTintChange={setBackgroundTint}
            onTemplateRestore={(templateId) => {
              setSelectedTemplateId(templateId)
              if (draft) {
                const next = { ...draft, templateId }
                setDraft(next)
                saveEventDraft(next)
              }
            }}
          />
        ) : null}
        {hasCanvasError ? (
          <p role="alert" className="absolute top-1/2 rounded bg-white px-4 py-2 text-danger">
            {he.invitationEditor.actions.loadFailed}
          </p>
        ) : null}
      </main>
      {selectedTool ? (
        <EditorToolPanel
          selectedTool={selectedTool}
          selectedTemplateId={selectedTemplateId}
          onTemplateSelect={(templateId) => void handleTemplateSelect(templateId)}
          templateCategory={templateCategory}
          onTemplateCategoryChange={setTemplateCategory}
          onClose={() => setSelectedTool(null)}
          selection={selection}
          onAddText={(text) => canvasRef.current?.addText(text)}
          onUpdateText={(patch) => canvasRef.current?.updateText(patch)}
          onAddSticker={async (stickerId) => {
            setIsAddingSticker(true)
            try {
              const didAdd = await canvasRef.current?.addSticker(stickerId)
              if (!didAdd) setSaveStatus(he.invitationEditor.actions.stickerFailed)
              else closeMobilePanel()
            } finally {
              setIsAddingSticker(false)
            }
          }}
          isAddingSticker={isAddingSticker}
          onImageBusyChange={setIsAddingImage}
          onRemoveImage={(assetId) => canvasRef.current?.removeImages(assetId)}
          onAddImage={async (asset) => {
            const added = await canvasRef.current?.addImage(asset)
            if (!added) throw new Error('Image could not be added')
            closeMobilePanel()
          }}
          backgroundTint={backgroundTint}
          onBackgroundTintChange={(tint) => {
            canvasRef.current?.setBackgroundTint(tint)
            setBackgroundTint(tint)
          }}
        />
      ) : null}
      <EditorTools
        isReady={isCanvasReady}
        selectedTool={selectedTool}
        isPanelOpen={selectedTool !== null}
        onSelect={handleToolSelect}
      />
      <div className={selectedTool ? 'hidden md:block' : undefined}>
        <EditorFooter
          onBack={handleBack}
          onSave={() => void handleSave()}
          onUndo={() => canvasRef.current?.undo()}
          onRedo={() => canvasRef.current?.redo()}
          isReady={
            isCanvasReady &&
            !isAddingSticker &&
            !isAddingImage &&
            !isApplyingTemplate &&
            !isSaving &&
            auth.status !== AuthStatus.Initialising
          }
          saveStatus={saveStatus}
          zoom={zoom}
          onZoomChange={(value) => {
            canvasRef.current?.setViewZoom(value)
            setZoom(value)
          }}
          isPanelOpen={selectedTool !== null}
        />
      </div>
      <Dialog
        open={isExitDialogOpen}
        onOpenChange={(open) => {
          if (!open) cancelBrowserBack()
          setIsExitDialogOpen(open)
        }}
        title={he.invitationEditor.exitDialog.title}
        description={he.invitationEditor.exitDialog.description}
        closeLabel={he.invitationEditor.exitDialog.close}
        footer={
          <>
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                cancelBrowserBack()
                setIsExitDialogOpen(false)
              }}
            >
              {he.invitationEditor.exitDialog.cancel}
            </Button>
            <Button type="button" color="accent" onClick={confirmExit}>
              {he.invitationEditor.exitDialog.confirm}
            </Button>
          </>
        }
      >
        <p className="text-right text-neutral-700">{he.invitationEditor.exitDialog.description}</p>
      </Dialog>
      <AuthModal
        open={isAuthOpen}
        onOpenChange={(open) => {
          if (!open) isLeavingRef.current = false
          setIsAuthOpen(open)
        }}
        redirectTo={ROUTES.createGuests}
      />
      {photoSelection ? (
        <EditorPhotoDialog
          key={photoSelection.frame.id}
          selection={photoSelection}
          onClose={() => setPhotoSelection(null)}
          onApply={async (asset, crop) =>
            (await canvasRef.current?.replacePhoto(photoSelection.frame.id, asset, crop)) ?? false
          }
        />
      ) : null}
    </div>
  )
}
