'use client'

import Image from 'next/image'
import { useEffect, useRef, useState } from 'react'

import { Select } from '@/components/base/select'
import { EventTypeSelector } from '@/components/create/event-type-selector'
import type { EventType } from '@/domain/event-types'
import { listInvitationTemplates } from '@/domain/invitation-templates'
import { he } from '@/i18n/he'
import { EditorColorPicker } from './editor-color-picker'
import { EditorBackgroundPanel, type BackgroundTint } from './editor-background-panel'
import { EditorControlTooltip } from './editor-control-tooltip'
import { EditorStickerPanel } from './editor-sticker-panel'
import { EditorImagePanel } from './editor-image-panel'
import type { InvitationMedia } from '@/domain/invitation-media'
import type { TextAlignment, TextSelection } from './invitation-canvas'

export type ImplementedEditorTool = 'template' | 'text' | 'sticker' | 'background' | 'image'

interface EditorToolPanelProps {
  templateCategory: EventType
  onTemplateCategoryChange: (category: EventType) => void
  selectedTool: ImplementedEditorTool
  selectedTemplateId: string
  onTemplateSelect: (templateId: string) => void
  onClose: () => void
  selection: TextSelection | null
  onAddText: (text: string) => void
  onUpdateText: (patch: Partial<TextSelection>) => void
  onAddSticker: (stickerId: string) => Promise<void>
  onAddImage: (asset: InvitationMedia) => Promise<void>
  onRemoveImage: (assetId: string) => void
  onImageBusyChange: (isBusy: boolean) => void
  isAddingSticker: boolean
  backgroundTint: BackgroundTint
  onBackgroundTintChange: (tint: BackgroundTint) => void
}

function ClosePanelButton({ onClose }: Pick<EditorToolPanelProps, 'onClose'>): React.JSX.Element {
  return (
    <button
      type="button"
      aria-label={he.invitationEditor.panels.close}
      onClick={onClose}
      className="flex size-6 shrink-0 cursor-pointer items-center justify-center text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary md:hidden"
    >
      <svg viewBox="0 0 16 16" fill="none" className="size-4 md:hidden" aria-hidden="true">
        <path d="M3 3l10 10M13 3L3 13" stroke="currentColor" strokeLinecap="round" />
      </svg>
    </button>
  )
}

function PanelHeader({
  title,
  onClose,
}: {
  title: string
  onClose: () => void
}): React.JSX.Element {
  return (
    <header className="flex h-[60px] shrink-0 items-center justify-between border-y border-neutral-200 px-5 md:h-[83px]">
      <h2 className="text-base font-normal text-danger">{title}</h2>
      <ClosePanelButton onClose={onClose} />
    </header>
  )
}

function TemplatePanel({
  templateCategory,
  onTemplateCategoryChange,
  onClose,
  selectedTemplateId,
  onTemplateSelect,
}: Pick<
  EditorToolPanelProps,
  | 'templateCategory'
  | 'onTemplateCategoryChange'
  | 'onClose'
  | 'selectedTemplateId'
  | 'onTemplateSelect'
>) {
  return (
    <>
      <header className="flex h-[60px] shrink-0 items-center border-y border-neutral-200 md:h-[83px]">
        <EventTypeSelector
          variant="template-filter"
          value={templateCategory}
          onValueChange={onTemplateCategoryChange}
        />
        <div className="me-5 md:hidden">
          <ClosePanelButton onClose={onClose} />
        </div>
      </header>
      <div className="grid min-h-0 flex-1 auto-rows-max grid-cols-[repeat(2,minmax(0,1fr))] content-start gap-2.5 overflow-y-auto px-5 pt-5 pb-[15px]">
        {listInvitationTemplates(templateCategory).map((template, index) => {
          return (
            <button
              key={template.id}
              type="button"
              aria-label={`${he.invitationEditor.panels.templates.option} ${index + 1}`}
              aria-pressed={selectedTemplateId === template.id}
              onClick={() => onTemplateSelect(template.id)}
              style={{ aspectRatio: `${template.width}/${template.height}` }}
              className={`relative block w-full cursor-pointer overflow-hidden border bg-neutral-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${selectedTemplateId === template.id ? 'border-primary' : 'border-neutral-300'}`}
            >
              <Image
                src={template.preview}
                unoptimized
                alt=""
                fill
                sizes="(min-width: 768px) 138px, calc((100vw - 50px) / 2)"
                className={`object-contain ${template.cropInset ? 'scale-[1.03]' : ''}`}
              />
            </button>
          )
        })}
      </div>
    </>
  )
}

function NumberControl({
  label,
  value,
  min,
  max,
  onChange,
  disabled = false,
}: {
  label: string
  value: number
  min: number
  max: number
  onChange: (value: number) => void
  disabled?: boolean
}): React.JSX.Element {
  return (
    <div className={`flex flex-col gap-2 ${disabled ? 'opacity-40' : ''}`}>
      <span className="text-sm text-neutral-600">{label}</span>
      <div className="grid h-6 grid-cols-[24px_minmax(0,1fr)_24px] items-center gap-1" dir="ltr">
        <EditorControlTooltip
          className="shrink-0"
          label={`${he.invitationEditor.panels.text.increase} ${label}`}
        >
          <button
            type="button"
            aria-label={`${he.invitationEditor.panels.text.increase} ${label}`}
            disabled={disabled}
            onClick={() => onChange(Math.min(max, Math.round(value) + 1))}
            className="flex size-6 cursor-pointer items-center justify-center text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed"
          >
            <Image src="/editor/text-increase.svg" alt="" width={23.2963} height={23.2963} />
          </button>
        </EditorControlTooltip>
        <output
          dir="ltr"
          className="min-w-0 text-center text-sm tabular-nums leading-6 text-neutral-900"
        >
          {Math.round(value)}
        </output>
        <EditorControlTooltip
          className="shrink-0"
          label={`${he.invitationEditor.panels.text.decrease} ${label}`}
        >
          <button
            type="button"
            aria-label={`${he.invitationEditor.panels.text.decrease} ${label}`}
            disabled={disabled}
            onClick={() => onChange(Math.max(min, Math.round(value) - 1))}
            className="flex size-6 cursor-pointer items-center justify-center text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed"
          >
            <Image src="/editor/text-decrease.svg" alt="" width={23.2963} height={23.2963} />
          </button>
        </EditorControlTooltip>
      </div>
    </div>
  )
}

interface FormatButtonProps {
  label: string
  isPressed: boolean
  onClick: () => void
  children: React.ReactNode
  disabled?: boolean
}

function FormatButton({
  label,
  isPressed,
  onClick,
  children,
  disabled = false,
}: FormatButtonProps) {
  return (
    <EditorControlTooltip label={label} className="size-6">
      <button
        type="button"
        aria-label={label}
        aria-pressed={isPressed}
        disabled={disabled}
        onClick={onClick}
        className="flex size-6 cursor-pointer items-center justify-center text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-40"
      >
        {children}
      </button>
    </EditorControlTooltip>
  )
}

function RangeControl({
  label,
  value,
  min = -20,
  max = 20,
  onChange,
  disabled = false,
}: {
  label: string
  value: number
  min?: number
  max?: number
  onChange: (value: number) => void
  disabled?: boolean
}): React.JSX.Element {
  return (
    <div className={`flex items-center gap-2 ${disabled ? 'opacity-40' : ''}`}>
      <span className="w-[48px] shrink-0 text-base text-neutral-900">{label}</span>
      <output
        dir="ltr"
        className="flex h-6 w-[22px] shrink-0 items-center justify-center rounded-sm border border-neutral-300 bg-white text-sm text-neutral-900"
      >
        {value}
      </output>
      <input
        type="range"
        aria-label={label}
        min={min}
        max={max}
        value={value}
        disabled={disabled}
        onChange={(event) => onChange(Number(event.target.value))}
        className="editor-range min-w-0 flex-1"
      />
    </div>
  )
}

function TextPanel({
  onClose,
  selection,
  onAddText,
  onUpdateText,
}: Pick<EditorToolPanelProps, 'onClose' | 'selection' | 'onAddText' | 'onUpdateText'>) {
  const copy = he.invitationEditor.panels.text
  const [newText, setNewText] = useState('')
  const [openControl, setOpenControl] = useState<
    'fill' | 'stroke' | 'alignment' | 'line' | 'spacing' | null
  >(null)
  const popupAreaRef = useRef<HTMLDivElement>(null)
  const outlineAreaRef = useRef<HTMLDivElement>(null)

  useEffect(() => setOpenControl(null), [selection?.id])
  useEffect(() => {
    if (!openControl) return
    const handleOutsideClick = (event: MouseEvent): void => {
      if (event.target instanceof Element && event.target.closest('[data-editor-color-picker]'))
        return
      if (
        event.target instanceof Node &&
        !popupAreaRef.current?.contains(event.target) &&
        !outlineAreaRef.current?.contains(event.target)
      ) {
        setOpenControl(null)
      }
    }
    const handleKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') setOpenControl(null)
    }
    document.addEventListener('pointerdown', handleOutsideClick)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('pointerdown', handleOutsideClick)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [openControl])

  const toggleControl = (control: typeof openControl): void => {
    setOpenControl((current) => (current === control ? null : control))
  }

  return (
    <>
      <PanelHeader title={copy.title} onClose={onClose} />
      <form
        className="flex flex-col gap-7 overflow-y-auto px-[15px] py-[15px] md:px-5"
        onSubmit={(event) => event.preventDefault()}
      >
        <label className="flex flex-col gap-2 text-sm text-neutral-600">
          {copy.contentLabel}
          <textarea
            rows={Math.max(1, (selection?.text ?? newText).split('\n').length)}
            wrap="off"
            value={selection?.text ?? newText}
            placeholder={copy.placeholder}
            disabled={!selection}
            onChange={(event) =>
              selection
                ? onUpdateText({ text: event.target.value })
                : setNewText(event.target.value)
            }
            className="max-h-40 min-h-7 w-full resize-y border-b border-neutral-300 bg-transparent pb-2 text-right text-base text-neutral-900 outline-none focus:border-primary disabled:cursor-not-allowed disabled:opacity-50"
          />
        </label>

        {!selection ? (
          <button
            type="button"
            onClick={() => {
              onAddText(newText || copy.placeholder)
              setNewText('')
            }}
            className="cursor-pointer rounded-full border border-primary px-3 py-1 text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            {copy.add}
          </button>
        ) : null}

        <div className="grid grid-cols-[1fr_81px] gap-5">
          <Select
            ariaLabel={copy.fontFamily}
            label={copy.fontFamily}
            value={selection?.fontFamily ?? 'Heebo'}
            options={[
              ...new Set([
                'Heebo',
                'Gveret Levin',
                'Frank Ruhl Libre',
                ...(selection ? [selection.fontFamily] : []),
              ]),
            ].map((family) => ({ label: family, value: family }))}
            onValueChange={(value) => onUpdateText({ fontFamily: String(value) })}
            isDisabled={!selection}
            className="min-w-0"
            iconClassName="text-primary"
          />
          <NumberControl
            label={copy.fontSize}
            value={selection?.fontSize ?? 16}
            min={8}
            max={144}
            onChange={(value) => onUpdateText({ fontSize: value })}
            disabled={!selection}
          />
        </div>

        <div ref={popupAreaRef} className="flex flex-col gap-7">
          <div className="relative flex items-center justify-between" dir="rtl">
            <FormatButton
              label={copy.bold}
              isPressed={selection?.isBold ?? false}
              onClick={() => onUpdateText({ isBold: !selection?.isBold })}
              disabled={!selection}
            >
              <Image src="/editor/text-bold.svg" alt="" width={16} height={16} />
            </FormatButton>
            <FormatButton
              label={copy.italic}
              isPressed={selection?.isItalic ?? false}
              onClick={() => onUpdateText({ isItalic: !selection?.isItalic })}
              disabled={!selection}
            >
              <Image src="/editor/text-italic.svg" alt="" width={16} height={16} />
            </FormatButton>
            <FormatButton
              label={copy.fill}
              isPressed={openControl === 'fill'}
              onClick={() => toggleControl('fill')}
              disabled={!selection}
            >
              <span
                className="size-4 rounded-[2px] border border-primary"
                style={{ backgroundColor: selection?.fill }}
              />
            </FormatButton>
            <FormatButton
              label={copy.alignment}
              isPressed={openControl === 'alignment'}
              onClick={() => toggleControl('alignment')}
              disabled={!selection}
            >
              <span
                dir="ltr"
                data-alignment={selection?.textAlign ?? 'right'}
                className={`flex w-4 flex-col gap-[3px] ${selection?.textAlign === 'left' ? 'items-start' : selection?.textAlign === 'center' ? 'items-center' : 'items-end'}`}
              >
                {(selection?.textAlign ?? 'right') === 'right' ? (
                  <Image src="/editor/text-align-right.svg" alt="" width={16.0273} height={16} />
                ) : (
                  <>
                    <span className="h-px w-4 bg-primary" />
                    <span
                      className={`h-px ${selection?.textAlign === 'justify' ? 'w-4' : 'w-2.5'} bg-primary`}
                    />
                    <span className="h-px w-4 bg-primary" />
                  </>
                )}
              </span>
            </FormatButton>
            <FormatButton
              label={copy.lineHeight}
              isPressed={openControl === 'line'}
              onClick={() => toggleControl('line')}
              disabled={!selection}
            >
              <Image src="/editor/text-line-height.svg" alt="" width={16.0273} height={16} />
            </FormatButton>
            <FormatButton
              label={copy.letterSpacing}
              isPressed={openControl === 'spacing'}
              onClick={() => toggleControl('spacing')}
              disabled={!selection}
            >
              <Image src="/editor/text-spacing.svg" alt="" width={16} height={16} />
            </FormatButton>
            {selection && openControl === 'alignment' ? (
              <div className="absolute bottom-full left-[35%] z-10 mb-1 flex flex-col border border-neutral-300 bg-white shadow-sm">
                {(['right', 'center', 'left', 'justify'] as const).map((alignment) => (
                  <EditorControlTooltip key={alignment} label={copy.alignOptions[alignment]}>
                    <button
                      type="button"
                      aria-label={copy.alignOptions[alignment]}
                      aria-pressed={selection.textAlign === alignment}
                      onClick={() => {
                        onUpdateText({ textAlign: alignment as TextAlignment })
                        setOpenControl(null)
                      }}
                      className="flex h-7 w-7 items-center justify-center text-primary hover:bg-neutral-100 focus-visible:outline-2 focus-visible:outline-primary"
                    >
                      <span
                        dir="ltr"
                        className={`flex w-4 flex-col gap-[3px] ${alignment === 'left' ? 'items-start' : alignment === 'center' ? 'items-center' : 'items-end'}`}
                      >
                        <span className="h-px w-4 bg-primary" />
                        <span
                          className={`h-px ${alignment === 'justify' ? 'w-4' : 'w-2.5'} bg-primary`}
                        />
                        <span className="h-px w-4 bg-primary" />
                      </span>
                    </button>
                  </EditorControlTooltip>
                ))}
              </div>
            ) : null}
            {selection && openControl === 'line' ? (
              <div className="absolute bottom-full left-[19%] z-10 mb-1 flex h-[114px] w-[34px] flex-col items-center justify-between rounded-sm border border-neutral-300 bg-white px-1 py-1 shadow-sm">
                <div className="relative h-[78px] w-6">
                  <span className="pointer-events-none absolute top-[7px] bottom-[7px] left-1/2 w-px -translate-x-1/2 bg-primary" />
                  <span
                    className="pointer-events-none absolute left-1/2 size-4 -translate-x-1/2 translate-y-1/2 rounded-full border border-primary bg-white"
                    style={{ bottom: `calc(7px + ${selection.lineSpacing * 0.64}px)` }}
                  />
                  <input
                    type="range"
                    aria-label={copy.lineHeight}
                    min={0}
                    max={100}
                    value={selection.lineSpacing}
                    onChange={(event) => onUpdateText({ lineSpacing: Number(event.target.value) })}
                    className="absolute inset-0 h-full w-full cursor-pointer opacity-0 [direction:rtl] [writing-mode:vertical-lr]"
                  />
                </div>
                <output className="text-xs text-neutral-900">{selection.lineSpacing}</output>
              </div>
            ) : null}
            {selection && openControl === 'spacing' ? (
              <div
                className="absolute bottom-full left-0 z-10 mb-1 flex h-9 w-[115px] items-center gap-1 rounded-sm border border-neutral-300 bg-white px-1 shadow-sm"
                dir="ltr"
              >
                <input
                  type="range"
                  aria-label={copy.letterSpacing}
                  min={0}
                  max={100}
                  value={selection.charSpacing}
                  onChange={(event) => onUpdateText({ charSpacing: Number(event.target.value) })}
                  className="editor-range min-w-0 flex-1"
                />
                <output className="text-xs text-neutral-900">{selection.charSpacing}</output>
              </div>
            ) : null}
          </div>

          {selection && openControl === 'fill' ? (
            <EditorColorPicker
              color={selection.fill}
              opacity={selection.fillOpacity}
              onChange={(fill, fillOpacity) => onUpdateText({ fill, fillOpacity })}
            />
          ) : null}
        </div>

        <label
          className={`flex flex-col gap-3 text-sm text-neutral-600 ${selection ? '' : 'opacity-40'}`}
        >
          {copy.curve}
          <input
            type="range"
            aria-label={copy.curve}
            min="0"
            max="100"
            value={selection?.curve ?? 50}
            disabled={!selection}
            onChange={(event) => onUpdateText({ curve: Number(event.target.value) })}
            className="editor-range w-full"
          />
        </label>

        <div
          ref={outlineAreaRef}
          className={`flex flex-col gap-3 ${selection ? '' : 'opacity-40'}`}
        >
          <span className="text-sm text-neutral-600">{copy.outline}</span>
          <div className="flex items-center gap-2" dir="rtl">
            <FormatButton
              label={copy.outline}
              isPressed={openControl === 'stroke'}
              onClick={() => toggleControl('stroke')}
              disabled={!selection}
            >
              <span
                className="size-4 rounded-[2px] border border-primary"
                style={{
                  backgroundColor: selection?.stroke,
                  opacity: selection?.strokeOpacity ?? 1,
                }}
              />
            </FormatButton>
            <EditorControlTooltip label={`${copy.decrease} ${copy.outline}`}>
              <button
                type="button"
                aria-label={`${copy.decrease} ${copy.outline}`}
                disabled={!selection}
                onClick={() =>
                  onUpdateText({
                    strokeWidth: Math.max(0, Math.round(selection?.strokeWidth ?? 1) - 1),
                  })
                }
                className="flex size-6 cursor-pointer items-center justify-center text-primary disabled:cursor-not-allowed"
              >
                <Image src="/editor/text-decrease.svg" alt="" width={23.2963} height={23.2963} />
              </button>
            </EditorControlTooltip>
            <output className="min-w-5 text-center text-base text-neutral-900">
              {Math.round(selection?.strokeWidth ?? 1)}
            </output>
            <EditorControlTooltip label={`${copy.increase} ${copy.outline}`}>
              <button
                type="button"
                aria-label={`${copy.increase} ${copy.outline}`}
                disabled={!selection}
                onClick={() =>
                  onUpdateText({
                    strokeWidth: Math.min(10, Math.round(selection?.strokeWidth ?? 1) + 1),
                  })
                }
                className="flex size-6 cursor-pointer items-center justify-center text-primary disabled:cursor-not-allowed"
              >
                <Image src="/editor/text-increase.svg" alt="" width={23.2963} height={23.2963} />
              </button>
            </EditorControlTooltip>
          </div>
          {selection && openControl === 'stroke' ? (
            <EditorColorPicker
              color={selection.stroke}
              opacity={selection.strokeOpacity ?? 1}
              ariaLabel={copy.outline}
              onChange={(stroke, strokeOpacity) =>
                onUpdateText({
                  stroke,
                  strokeOpacity,
                  strokeWidth: Math.max(1, Math.round(selection.strokeWidth)),
                })
              }
            />
          ) : null}
        </div>

        <fieldset className={`flex flex-col gap-3 ${selection ? '' : 'opacity-40'}`}>
          <legend className="mb-3 text-sm text-neutral-600">{copy.shadow}</legend>
          <RangeControl
            label={copy.blur}
            value={selection?.shadowBlur ?? 0}
            min={0}
            max={20}
            disabled={!selection}
            onChange={(shadowBlur) => onUpdateText({ shadowBlur })}
          />
          <RangeControl
            label={copy.offsetX}
            value={selection?.shadowOffsetX ?? 0}
            disabled={!selection}
            onChange={(shadowOffsetX) => onUpdateText({ shadowOffsetX })}
          />
          <RangeControl
            label={copy.offsetY}
            value={selection?.shadowOffsetY ?? 0}
            disabled={!selection}
            onChange={(shadowOffsetY) => onUpdateText({ shadowOffsetY })}
          />
        </fieldset>
      </form>
    </>
  )
}

export function EditorToolPanel({
  selectedTool,
  selectedTemplateId,
  onTemplateSelect,
  templateCategory,
  onTemplateCategoryChange,
  onClose,
  selection,
  onAddText,
  onUpdateText,
  onAddSticker,
  onAddImage,
  onRemoveImage,
  onImageBusyChange,
  isAddingSticker,
  backgroundTint,
  onBackgroundTintChange,
}: EditorToolPanelProps): React.JSX.Element {
  return (
    <aside
      aria-label={he.invitationEditor.panels.ariaLabel}
      className="fixed inset-x-0 top-0 bottom-[41px] z-20 flex flex-col overflow-hidden bg-white md:inset-y-0 md:right-[74px] md:left-auto md:w-[326px] md:border-r md:border-danger"
    >
      {selectedTool === 'template' ? (
        <TemplatePanel
          templateCategory={templateCategory}
          onTemplateCategoryChange={onTemplateCategoryChange}
          onClose={onClose}
          selectedTemplateId={selectedTemplateId}
          onTemplateSelect={onTemplateSelect}
        />
      ) : selectedTool === 'text' ? (
        <TextPanel
          onClose={onClose}
          selection={selection}
          onAddText={onAddText}
          onUpdateText={onUpdateText}
        />
      ) : selectedTool === 'image' ? (
        <>
          <PanelHeader title={he.invitationMedia.title} onClose={onClose} />
          <EditorImagePanel
            onAddImage={onAddImage}
            onRemoveImage={onRemoveImage}
            onBusyChange={onImageBusyChange}
          />
        </>
      ) : selectedTool === 'sticker' ? (
        <>
          <PanelHeader title={he.invitationEditor.panels.stickers.title} onClose={onClose} />
          <EditorStickerPanel onAddSticker={onAddSticker} isAddingSticker={isAddingSticker} />
        </>
      ) : (
        <>
          <PanelHeader title={he.invitationEditor.panels.background.title} onClose={onClose} />
          <EditorBackgroundPanel tint={backgroundTint} onChange={onBackgroundTintChange} />
        </>
      )}
    </aside>
  )
}
